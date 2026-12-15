import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function GET(req: Request) {
  const out = NextResponse.redirect(new URL("/", req.url));
  clearSessionCookie(out);
  return out;
}
