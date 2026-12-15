import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const threads = await pool.query(
    `SELECT thread_key,
            (array_agg(body ORDER BY id DESC))[1] AS last,
            (array_agg(who ORDER BY id DESC))[1] AS last_who,
            (array_agg(created_at ORDER BY id DESC))[1] AS last_at
     FROM chat_messages GROUP BY thread_key ORDER BY last_at DESC LIMIT 50`
  );
  const out = [];
  for (const t of threads.rows) {
    const msgs = await pool.query(
      "SELECT who, body, created_at FROM chat_messages WHERE thread_key = $1 ORDER BY id ASC LIMIT 200",
      [t.thread_key]
    );
    out.push({
      thread: t.thread_key,
      last: t.last,
      lastWho: t.last_who,
      lastAt: t.last_at,
      messages: msgs.rows,
    });
  }
  return NextResponse.json(out);
}

export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const thread = String(body.thread ?? "").trim();
  const text = String(body.body ?? "").trim().slice(0, 2000);
  if (!thread || !text) return NextResponse.json({ error: "내용이 비어 있습니다." }, { status: 400 });
  await pool.query("INSERT INTO chat_messages (thread_key, who, body) VALUES ($1,'admin',$2)", [thread, text]);
  return NextResponse.json({ ok: true });
}
