import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { clientKey, digits, squash, tooMany } from "@/lib/ratelimit";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// 비밀번호 찾기: 아이디·상호·연락처가 모두 맞으면 새 비밀번호로 바꾼다.
// (옛 비밀번호는 암호로 저장되어 있어 알려 줄 수 없고, 새로 정하는 방식입니다.)
export async function POST(req: Request) {
  await db();
  if (tooMany(clientKey(req, "reset-pw"), 6)) return fail("시도가 너무 많습니다. 잠시 뒤에 다시 해 주세요.", 429);

  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? "").trim();
  const company = squash(body.company);
  const phone = digits(body.phone);
  const pw = String(body.password ?? "");
  const pw2 = String(body.password2 ?? "");

  if (!username || !company || phone.length < 9) return fail("아이디, 상호, 연락처를 모두 입력하세요.", 400);
  if (pw.length < 6) return fail("새 비밀번호를 6자 이상 입력하세요.", 400);
  if (pw !== pw2) return fail("새 비밀번호가 서로 다릅니다.", 400);

  const row = (
    await pool.query("SELECT id, company, phone, role FROM members WHERE lower(username) = lower($1)", [username])
  ).rows[0] as { id: number; company: string; phone: string; role: string } | undefined;

  // 관리자 계정은 여기서 바꿀 수 없다. 어떤 항목이 틀렸는지는 알려 주지 않는다.
  if (!row || row.role === "admin" || squash(row.company) !== company || digits(row.phone) !== phone) {
    return fail("입력하신 정보와 일치하는 회원이 없습니다.", 404);
  }
  await pool.query("UPDATE members SET password_hash = $1 WHERE id = $2", [hashPassword(pw), row.id]);
  return NextResponse.json({ ok: true });
}
