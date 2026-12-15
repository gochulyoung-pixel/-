import path from "path";
import fs from "fs/promises";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
};

// 관리자만 가입 회원의 사업자등록증 사진을 볼 수 있다.
export async function GET(req: Request) {
  await db();
  if (!(await requireAdmin())) return new Response("forbidden", { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return new Response("not found", { status: 404 });
  const row = (await pool.query("SELECT doc_file FROM members WHERE id = $1", [id])).rows[0];
  const file = String(row?.doc_file ?? "");
  if (!/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(file)) return new Response("not found", { status: 404 });
  try {
    const buf = await fs.readFile(path.join(process.env.STORAGE_DIR || ".", "bizdocs", file));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": TYPES[file.split(".").pop()!] ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
