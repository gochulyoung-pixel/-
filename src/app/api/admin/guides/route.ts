import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const NO_ADMIN = { error: "관리자 권한이 필요합니다." };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  const res = await pool.query("SELECT id, title, body, sort FROM guides ORDER BY sort, id");
  return NextResponse.json(res.rows);
}

// 새 항목 만들기 / 고치기 / 순서 바꾸기
export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  const b = await req.json().catch(() => ({}));

  // 순서 바꾸기: { id, move: "up" | "down" }
  if (b.move) {
    const id = Number(b.id);
    const ids = (await pool.query("SELECT id FROM guides ORDER BY sort, id")).rows.map((r) => r.id as number);
    const i = ids.indexOf(id);
    if (i < 0) return bad("항목이 없습니다.", 404);
    const j = b.move === "up" ? i - 1 : b.move === "down" ? i + 1 : -1;
    if (j >= 0 && j < ids.length) {
      [ids[i], ids[j]] = [ids[j], ids[i]];
      for (let k = 0; k < ids.length; k++) await pool.query("UPDATE guides SET sort = $1 WHERE id = $2", [k + 1, ids[k]]);
    }
    return NextResponse.json({ ok: true });
  }

  const title = String(b.title ?? "").trim();
  const body = String(b.body ?? "").replace(/\r/g, "");
  if (!title) return bad("제목을 입력하세요.");
  if (title.length > 30) return bad("제목은 30자까지 쓸 수 있습니다.");
  if (body.length > 10000) return bad("내용이 너무 깁니다. (10,000자까지)");

  if (b.id) {
    const r = await pool.query("UPDATE guides SET title = $1, body = $2, updated_at = now() WHERE id = $3", [title, body, Number(b.id)]);
    if (!r.rowCount) return bad("항목이 없습니다.", 404);
    return NextResponse.json({ ok: true, id: Number(b.id) });
  }
  const r = await pool.query(
    "INSERT INTO guides (title, body, sort) VALUES ($1, $2, COALESCE((SELECT MAX(sort) FROM guides), 0) + 1) RETURNING id",
    [title, body]
  );
  return NextResponse.json({ ok: true, id: r.rows[0].id });
}

export async function DELETE(req: Request) {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const r = await pool.query("DELETE FROM guides WHERE id = $1", [Number(b.id)]);
  if (!r.rowCount) return bad("항목이 없습니다.", 404);
  return NextResponse.json({ ok: true });
}
