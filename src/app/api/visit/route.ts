import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { pool } from "@/lib/db";

let ready: Promise<unknown> | null = null;
function ensureTable() {
  if (!ready) {
    ready = pool
      .query("CREATE TABLE IF NOT EXISTS visit_days (day date PRIMARY KEY, count integer NOT NULL DEFAULT 0)")
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// 방문자 수: 같은 브라우저는 하루에 한 번만 센다 (한국 시간 기준)
export async function POST() {
  await ensureTable();
  const today = new Date().toLocaleDateString("sv", { timeZone: "Asia/Seoul" });
  const store = await cookies();
  const seen = store.get("kk_visit")?.value === today;
  if (!seen) {
    await pool.query(
      `INSERT INTO visit_days (day, count) VALUES ($1, 1)
       ON CONFLICT (day) DO UPDATE SET count = visit_days.count + 1`,
      [today]
    );
  }
  const r = await pool.query(
    `SELECT COALESCE(SUM(count), 0)::int AS total,
            COALESCE(SUM(count) FILTER (WHERE day = $1), 0)::int AS today
     FROM visit_days`,
    [today]
  );
  const out = NextResponse.json({ today: r.rows[0].today, total: r.rows[0].total });
  if (!seen) {
    out.cookies.set("kk_visit", today, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 });
  }
  return out;
}
