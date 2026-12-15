import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { compareBrands, parseBrandNames } from "@/lib/brand";

export async function GET() {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const rows = (
    await pool.query(
      `SELECT b.name, count(p.id)::int AS cnt
       FROM brands b LEFT JOIN products p ON p.brand = b.name
       GROUP BY b.name`
    )
  ).rows as { name: string; cnt: number }[];
  rows.sort((a, b) => compareBrands(a.name, b.name));
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const names = parseBrandNames(String(body.names ?? ""));
  if (!names.length) {
    return NextResponse.json({ error: "등록할 브랜드 이름이 없습니다." }, { status: 400 });
  }
  if (names.length > 3000) {
    return NextResponse.json({ error: "한 번에 3000개까지 등록할 수 있습니다." }, { status: 400 });
  }
  const res = await pool.query(
    `INSERT INTO brands (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING`,
    [names]
  );
  return NextResponse.json({ ok: true, requested: names.length, added: res.rowCount ?? 0 });
}
