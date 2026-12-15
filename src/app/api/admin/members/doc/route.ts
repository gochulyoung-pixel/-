import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getFile } from "@/lib/storage";

// 관리자만 가입 회원의 사업자등록증 사진을 볼 수 있다.
export async function GET(req: Request) {
  await db();
  if (!(await requireAdmin())) return new Response("forbidden", { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return new Response("not found", { status: 404 });
  const row = (await pool.query("SELECT doc_file FROM members WHERE id = $1", [id])).rows[0];
  const file = String(row?.doc_file ?? "");
  if (!/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(file)) return new Response("not found", { status: 404 });
  const f = await getFile(`bizdocs/${file}`);
  if (!f) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: { "Content-Type": f.contentType, "Cache-Control": "private, no-store" },
  });
}
