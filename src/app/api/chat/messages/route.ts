import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";

export async function GET(req: Request) {
  await db();
  const thread = new URL(req.url).searchParams.get("thread") ?? "";
  if (!thread) return NextResponse.json([]);
  const res = await pool.query(
    "SELECT who, body, created_at FROM chat_messages WHERE thread_key = $1 ORDER BY id ASC LIMIT 200",
    [thread]
  );
  return NextResponse.json(res.rows);
}

export async function POST(req: Request) {
  await db();
  const body = await req.json().catch(() => ({}));
  const thread = String(body.thread ?? "").trim();
  const text = String(body.body ?? "").trim().slice(0, 2000);
  if (!thread || !text) {
    return NextResponse.json({ error: "내용이 비어 있습니다." }, { status: 400 });
  }
  await pool.query("INSERT INTO chat_messages (thread_key, who, body) VALUES ($1,'user',$2)", [thread, text]);
  return NextResponse.json({ ok: true });
}
