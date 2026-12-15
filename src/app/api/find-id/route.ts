import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { clientKey, digits, squash, tooMany } from "@/lib/ratelimit";

// 아이디 찾기: 가입할 때 적은 상호와 연락처가 모두 맞으면 아이디를 알려 준다.
export async function POST(req: Request) {
  await db();
  if (tooMany(clientKey(req, "find-id"), 8)) {
    return NextResponse.json({ error: "시도가 너무 많습니다. 잠시 뒤에 다시 해 주세요." }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const company = squash(body.company);
  const phone = digits(body.phone);
  if (!company || phone.length < 9) {
    return NextResponse.json({ error: "상호와 연락처를 입력하세요." }, { status: 400 });
  }
  const rows = (
    await pool.query(
      "SELECT username, company, phone FROM members WHERE role <> 'admin' AND company <> '' AND phone <> ''"
    )
  ).rows as { username: string; company: string; phone: string }[];
  const found = rows.filter((r) => squash(r.company) === company && digits(r.phone) === phone).map((r) => r.username);
  if (!found.length) {
    return NextResponse.json({ error: "입력하신 정보와 일치하는 회원이 없습니다." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, usernames: found });
}
