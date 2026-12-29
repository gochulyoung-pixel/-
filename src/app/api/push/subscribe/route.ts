import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { removeSubscription, saveSubscription } from "@/lib/push";

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

// 알림 신청 저장
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { subscription?: Sub };
  const s = body.subscription;
  if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 1000) {
    return NextResponse.json({ error: "잘못된 알림 신청입니다." }, { status: 400 });
  }
  const session = await getSession().catch(() => null);
  await saveSubscription({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, session?.id ?? null);
  return NextResponse.json({ ok: true });
}

// 알림 끄기
export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  await removeSubscription(String(body.endpoint));
  return NextResponse.json({ ok: true });
}
