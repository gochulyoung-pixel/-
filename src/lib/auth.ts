import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { pool } from "./db";

// 로그인 표시를 서명하는 비밀값. 실제 서비스(production)에서는 반드시 환경 변수로 정해야 한다.
const SECRET = process.env.SESSION_SECRET || (process.env.NODE_ENV === "production" ? "" : "dev-secret");
export const COOKIE_NAME = "kk_session";

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(8).toString("hex");
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(check));
}

function sign(value: string) {
  if (!SECRET) throw new Error("SESSION_SECRET 환경 변수를 설정해야 합니다.");
  return crypto.createHmac("sha256", SECRET).update(value).digest("hex").slice(0, 32);
}

export function makeToken(memberId: number) {
  const v = String(memberId);
  return `${v}.${sign(v)}`;
}

export type Session = {
  id: number; username: string; name: string; role: string; status: string;
} | null;

export async function getSession(): Promise<Session> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const [v, sig] = raw.split(".");
  if (!v || sig !== sign(v)) return null;
  const res = await pool.query(
    "SELECT id, username, name, role, status FROM members WHERE id = $1",
    [Number(v)]
  );
  return res.rows[0] ?? null;
}

export async function requireApproved() {
  const s = await getSession();
  if (!s || s.status !== "approved") return null;
  return s;
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.role !== "admin") return null;
  return s;
}

export function setSessionCookie(res: NextResponse, memberId: number) {
  res.cookies.set(COOKIE_NAME, makeToken(memberId), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE_NAME, "", { path: "/", maxAge: 0 });
}
