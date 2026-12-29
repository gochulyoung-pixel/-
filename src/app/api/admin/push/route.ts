import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { sendToAll, subscriberCount } from "@/lib/push";

export const maxDuration = 120;

export async function GET() {
  await db();
  if (!(await requireAdmin())) return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  return NextResponse.json({ subscribers: await subscriberCount() });
}

// 관리자가 직접 알림 보내기
export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { title?: string; body?: string; url?: string };
  const title = String(b.title ?? "").trim().slice(0, 60);
  const body = String(b.body ?? "").trim().slice(0, 140);
  const url = String(b.url ?? "/").trim();
  if (!title || !body) return NextResponse.json({ error: "제목과 내용을 적어 주세요." }, { status: 400 });
  if (!url.startsWith("/")) return NextResponse.json({ error: "이동할 주소는 / 로 시작해야 합니다." }, { status: 400 });
  return NextResponse.json({ ok: true, ...(await sendToAll({ title, body, url })) });
}
