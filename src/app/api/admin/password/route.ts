import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin, hashPassword, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  await db();
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "관리자만 쓸 수 있습니다." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const current = String(body.current ?? "");
  const next = String(body.next ?? "");
  if (next.length < 8) {
    return NextResponse.json({ error: "새 비밀번호는 8자 이상이어야 합니다." }, { status: 400 });
  }
  const res = await pool.query("SELECT password_hash FROM members WHERE id = $1", [admin.id]);
  const row = res.rows[0];
  if (!row || !verifyPassword(current, row.password_hash)) {
    return NextResponse.json({ error: "현재 비밀번호가 맞지 않습니다." }, { status: 400 });
  }
  await pool.query("UPDATE members SET password_hash = $1 WHERE id = $2", [hashPassword(next), admin.id]);
  return NextResponse.json({ ok: true });
}
