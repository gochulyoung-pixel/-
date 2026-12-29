import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { deleteFolder } from "@/lib/storage";

export const maxDuration = 120;

// 선택한 상품을 한꺼번에: 품절 / 재입고 / 삭제
export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const codes: string[] = (Array.isArray(body.codes) ? body.codes : [])
    .map(String)
    .filter((c: string) => /^[A-Za-z0-9_-]{1,40}$/.test(c))
    .slice(0, 1000);
  if (!codes.length) return NextResponse.json({ error: "선택한 상품이 없습니다." }, { status: 400 });

  if (action === "soldout") {
    const r = await pool.query("UPDATE products SET sold_out = true WHERE code = ANY($1)", [codes]);
    return NextResponse.json({ ok: true, count: r.rowCount });
  }
  if (action === "restock") {
    // 판매를 다시 열고, 옵션별 품절도 모두 푼다. 수량이 0이면 100으로 채운다 (0이면 다시 품절이 되므로)
    const r = await pool.query(
      `UPDATE products SET sold_out = false, stock = CASE WHEN stock <= 0 THEN 100 ELSE stock END,
              sold_out_sizes = '[]', sold_out_colors = '[]', sold_out_options = '[]'
       WHERE code = ANY($1)`,
      [codes]
    );
    return NextResponse.json({ ok: true, count: r.rowCount });
  }
  if (action === "delete") {
    const r = await pool.query("DELETE FROM products WHERE code = ANY($1) RETURNING code", [codes]);
    const gone: string[] = r.rows.map((x) => x.code);
    await pool.query("DELETE FROM price_history WHERE code = ANY($1)", [gone]);
    let photoFails = 0;
    for (const c of gone) {
      try { await deleteFolder(`images/${c}`); } catch { photoFails++; }
    }
    return NextResponse.json({ ok: true, count: gone.length, photoFails });
  }
  return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
}
