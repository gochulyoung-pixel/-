import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { validateProfile } from "@/lib/profile";

// 내 배송 정보: 가입할 때 적은 받는 분 · 연락처 · 이메일 · 주소
export async function GET() {
  await db();
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const r = (
    await pool.query("SELECT recv_name, phone, email, addr_road, addr_detail FROM members WHERE id = $1", [s.id])
  ).rows[0];
  return NextResponse.json({
    recvName: r?.recv_name ?? "", phone: r?.phone ?? "", email: r?.email ?? "",
    addrRoad: r?.addr_road ?? "", addrDetail: r?.addr_detail ?? "",
  });
}

export async function POST(req: Request) {
  await db();
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const pv = validateProfile(body);
  if ("error" in pv) return NextResponse.json({ error: pv.error }, { status: 400 });
  const p = pv.value;
  await pool.query(
    "UPDATE members SET recv_name = $1, phone = $2, email = $3, addr_road = $4, addr_detail = $5 WHERE id = $6",
    [p.recvName, p.phone, p.email, p.addrRoad, p.addrDetail, s.id]
  );
  return NextResponse.json({ ok: true });
}
