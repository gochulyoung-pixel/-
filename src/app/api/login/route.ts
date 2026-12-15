import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  await db();
  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  const res = await pool.query(
    "SELECT id, password_hash, role, status FROM members WHERE username = $1",
    [username]
  );
  const row = res.rows[0];
  if (!row || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json({ error: "아이디 또는 비밀번호가 틀렸습니다." }, { status: 401 });
  }
  if (row.status === "suspended") {
    return NextResponse.json({ error: "정지된 회원입니다. 관리자에게 문의하세요." }, { status: 403 });
  }
  const out = NextResponse.json({ ok: true, role: row.role, status: row.status });
  setSessionCookie(out, row.id);
  return out;
}
