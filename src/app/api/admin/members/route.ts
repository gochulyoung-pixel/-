import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const res = await pool.query(
    `SELECT id, username, name, company, biz_no, phone, email, status, role, created_at,
            (doc_file <> '') AS has_doc
     FROM members ORDER BY (status = 'pending') DESC, id DESC LIMIT 200`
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
  if (!id || !["approved", "rejected", "suspended", "pending"].includes(status)) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const target = await pool.query("SELECT role FROM members WHERE id = $1", [id]);
  if (!target.rows[0] || target.rows[0].role === "admin") {
    return NextResponse.json({ error: "관리자 계정은 변경할 수 없습니다." }, { status: 400 });
  }
  await pool.query("UPDATE members SET status = $1 WHERE id = $2", [status, id]);
  return NextResponse.json({ ok: true });
}
