import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const res = await pool.query(
    `SELECT o.id, o.status, o.total, o.created_at, m.username,
            o.delivery_method, o.shipping_fee, o.recv_name, o.recv_phone, o.recv_addr,
            (SELECT json_agg(json_build_object('name', oi.name, 'size', oi.size, 'color', oi.color, 'qty', oi.qty, 'unit_price', oi.unit_price))
             FROM order_items oi WHERE oi.order_id = o.id) AS items
     FROM orders o JOIN members m ON m.id = o.member_id
     ORDER BY o.id DESC LIMIT 100`
  );
  return NextResponse.json(res.rows);
}

export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  const status = String(body.status ?? "");
  if (!id || !status) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  await pool.query("UPDATE orders SET status = $1 WHERE id = $2", [status, id]);
  return NextResponse.json({ ok: true });
}
