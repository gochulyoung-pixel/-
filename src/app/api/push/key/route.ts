import { NextResponse } from "next/server";
import { getVapid } from "@/lib/push";

// 브라우저가 알림을 신청할 때 쓰는 공개 열쇠
export async function GET() {
  const v = await getVapid();
  return NextResponse.json({ key: v.publicKey });
}
