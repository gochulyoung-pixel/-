import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const res = await pool.query("SELECT id, title, body, created_at FROM notices ORDER BY id DESC LIMIT 100");
  return NextResponse.json(res.rows);
}

export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim();
  if (!title) return NextResponse.json({ error: "제목이 필요합니다." }, { status: 400 });
  await pool.query("INSERT INTO notices (title, body) VALUES ($1,$2)", [title, String(body.body ?? "")]);
  return NextResponse.json({ ok: true });
}
