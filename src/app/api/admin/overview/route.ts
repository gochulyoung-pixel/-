import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

async function scalar(sql: string, params: unknown[] = []) {
  const r = await pool.query(sql, params);
  return r.rows[0]?.c ?? 0;
}

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const one = async (sql: string) => Number(await scalar(sql)) || 0;

  const newOrders = await one("SELECT count(*) AS c FROM orders WHERE status = '신규 주문' AND created_at::date = current_date");
  const shipping = await one("SELECT count(*) AS c FROM orders WHERE status IN ('상품 준비','배송 준비','배송 중')");
  const pendingMembers = await one("SELECT count(*) AS c FROM members WHERE status = 'pending'");
  const products = await one("SELECT count(*) AS c FROM products WHERE visible");
  const soldOut = await one("SELECT count(*) AS c FROM products WHERE sold_out");
  const doneUploads = await one("SELECT count(*) AS c FROM upload_jobs WHERE status = 'done'");

  let uploadErrors = 0;
  let openChats = 0;
  const lastJob = await pool.query("SELECT rows FROM upload_jobs ORDER BY id DESC LIMIT 1");
  if (lastJob.rows[0]) {
    const rows = lastJob.rows[0].rows ?? [];
    uploadErrors = rows.filter((r: { errors?: string[] }) => (r.errors ?? []).length > 0).length;
  }
  const chatThreads = await pool.query(
    `SELECT thread_key,
            (array_agg(who ORDER BY id DESC))[1] AS last_who
     FROM chat_messages GROUP BY thread_key`
  );
  openChats = chatThreads.rows.filter((t) => t.last_who === "user").length;

  return NextResponse.json({ newOrders, shipping, pendingMembers, products, soldOut, doneUploads, uploadErrors, openChats });
}
