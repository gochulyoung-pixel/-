import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseSizeCell } from "@/lib/sizes";
import { splitColors } from "@/lib/colors";
import { deleteFolder } from "@/lib/storage";

const NO_ADMIN = { error: "관리자 권한이 필요합니다." };

export async function GET() {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  const res = await pool.query(
    `SELECT code, name, brand, category, color, season, base_price, sizes, sold_out, stock,
            sold_out_sizes, sold_out_colors, sold_out_options,
            jsonb_array_length(images)::int AS image_count
     FROM products ORDER BY id DESC LIMIT 1000`
  );
  return NextResponse.json(res.rows);
}

// 상품 수정: 색상 · 사이즈 · 도매가 · 수량 · 품절
export async function POST(req: Request) {
  await db();
  const session = await requireAdmin();
  if (!session) return NextResponse.json(NO_ADMIN, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? "").trim();
  if (!code) return NextResponse.json({ error: "상품코드가 필요합니다." }, { status: 400 });

  const existing = await pool.query("SELECT base_price FROM products WHERE code = $1", [code]);
  if (!existing.rows[0]) return NextResponse.json({ error: "상품이 없습니다." }, { status: 404 });

  if (typeof body.soldOut === "boolean") {
    await pool.query("UPDATE products SET sold_out = $1 WHERE code = $2", [body.soldOut, code]);
  }

  if (body.color !== undefined) {
    await pool.query("UPDATE products SET color = $1 WHERE code = $2", [String(body.color).trim().slice(0, 100), code]);
  }

  if (body.stock !== undefined) {
    const stock = Math.floor(Number(body.stock));
    if (!Number.isFinite(stock) || stock < 0 || stock > 1_000_000) {
      return NextResponse.json({ error: "수량은 0 이상의 숫자로 입력하세요." }, { status: 400 });
    }
    // 수량이 0이면 품절, 0보다 크면 판매 재개
    await pool.query("UPDATE products SET stock = $1, sold_out = ($1 <= 0) WHERE code = $2", [stock, code]);
  }

  if (body.sizesText !== undefined) {
    const sizes = parseSizeCell(String(body.sizesText));
    if (!sizes) {
      return NextResponse.json({ error: "사이즈 형식이 올바르지 않습니다. 예) S/M/L/XL/JS(+2000)" }, { status: 400 });
    }
    await pool.query("UPDATE products SET sizes = $1 WHERE code = $2", [JSON.stringify(sizes), code]);
  }

  if (body.basePrice !== undefined) {
    const basePrice = Math.floor(Number(String(body.basePrice).replace(/,/g, "")));
    if (!Number.isFinite(basePrice) || basePrice <= 0) {
      return NextResponse.json({ error: "도매가는 0보다 큰 숫자로 입력하세요." }, { status: 400 });
    }
    const old = existing.rows[0].base_price;
    await pool.query("UPDATE products SET base_price = $1 WHERE code = $2", [basePrice, code]);
    if (old !== basePrice) {
      await pool.query(
        "INSERT INTO price_history (code, old_price, new_price, changed_by) VALUES ($1,$2,$3,$4)",
        [code, old, basePrice, session.username]
      );
    }
  }
  // 옵션(색상 + 사이즈)별 품절. 화면이 보낸 「품절인 옵션 전부」로 통째로 바꾼다.
  // 예전의 사이즈별 · 색상별 품절은 이 목록에 이미 풀어서 담겨 오므로 비운다.
  if (Array.isArray(body.soldOutOptions)) {
    const cur = (await pool.query("SELECT sizes, color FROM products WHERE code = $1", [code])).rows[0];
    const sizeNames = (cur.sizes as [string, number][]).map((s) => s[0]);
    const colorNames = splitColors(cur.color);
    const colorsOrBlank = colorNames.length ? colorNames : [""];
    const valid = new Set(colorsOrBlank.flatMap((c) => sizeNames.map((s) => `${c}|${s}`)));
    const opts = Array.from(new Set((body.soldOutOptions as unknown[]).map(String))).filter((k) => valid.has(k));
    await pool.query(
      "UPDATE products SET sold_out_options = $1, sold_out_sizes = '[]', sold_out_colors = '[]' WHERE code = $2",
      [JSON.stringify(opts), code]
    );
  }

  // 사이즈별 · 색상별 품절. 사이즈나 색상 이름이 바뀌면 없어진 이름은 자동으로 뺀다.
  if (
    body.soldOutSizes !== undefined || body.soldOutColors !== undefined ||
    body.sizesText !== undefined || body.color !== undefined
  ) {
    const cur = (
      await pool.query("SELECT sizes, color, sold_out_sizes, sold_out_colors FROM products WHERE code = $1", [code])
    ).rows[0];
    const sizeNames = (cur.sizes as [string, number][]).map((s) => s[0]);
    const colorNames = splitColors(cur.color);
    const pick = (want: unknown, have: string[], valid: string[]) =>
      (Array.isArray(want) ? want.map(String) : have).filter((x, i, a) => valid.includes(x) && a.indexOf(x) === i);
    const ss = pick(body.soldOutSizes, cur.sold_out_sizes, sizeNames);
    const cc = pick(body.soldOutColors, cur.sold_out_colors, colorNames);
    await pool.query("UPDATE products SET sold_out_sizes = $1, sold_out_colors = $2 WHERE code = $3", [
      JSON.stringify(ss), JSON.stringify(cc), code,
    ]);
    // 옵션 품절 목록에서도 없어진 색상 · 사이즈 조합은 뺀다
    const cur2 = (await pool.query("SELECT sold_out_options FROM products WHERE code = $1", [code])).rows[0];
    const valid2 = new Set((colorNames.length ? colorNames : [""]).flatMap((c) => sizeNames.map((s) => `${c}|${s}`)));
    const keep = ((cur2?.sold_out_options ?? []) as string[]).filter((k) => valid2.has(k));
    await pool.query("UPDATE products SET sold_out_options = $1 WHERE code = $2", [JSON.stringify(keep), code]);
  }
  return NextResponse.json({ ok: true });
}

// 상품 삭제 (주문 기록은 그대로 둔다)
export async function DELETE(req: Request) {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? "").trim();
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(code)) {
    return NextResponse.json({ error: "상품코드가 올바르지 않습니다." }, { status: 400 });
  }
  const res = await pool.query("DELETE FROM products WHERE code = $1", [code]);
  if (!res.rowCount) return NextResponse.json({ error: "상품이 없습니다." }, { status: 404 });
  await pool.query("DELETE FROM price_history WHERE code = $1", [code]);
  await deleteFolder(`images/${code}`).catch(() => {});
  return NextResponse.json({ ok: true });
}
