import path from "path";
import fs from "fs/promises";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segs } = await params;

  // segs 는 URL 경로를 / 로 나눈 배열. 마지막이 파일명, 나머지가 폴더 경로
  if (!segs || segs.length < 2) {
    return new Response("not found", { status: 404 });
  }

  // Next.js 가 이미 decodeURIComponent 처리함 — 그대로 사용
  const file = segs[segs.length - 1];
  // 폴더는 여러 세그먼트일 수 있으므로 join
  const codeParts = segs.slice(0, segs.length - 1);
  const code = codeParts.join(path.sep);

  // 경로 조작 방지
  const dangerous = (s: string) => s.includes("..") || s.includes("\0");
  if (!file || !code || dangerous(code) || dangerous(file)) {
    return new Response("not found", { status: 404 });
  }

  const root = process.env.STORAGE_DIR
    ? path.join(process.env.STORAGE_DIR, "images")
    : path.join(process.cwd(), "kkomakkampo-storage", "images");

  const full = path.join(root, code, file);

  // 루트 밖으로 탈출 방지
  if (!full.startsWith(root)) {
    return new Response("forbidden", { status: 403 });
  }

  try {
    // 한글 경로: Buffer.from 으로 읽기
    const buf = await fs.readFile(Buffer.from(full, "utf8"));
    const ext = file.split(".").pop()?.toLowerCase() ?? "";
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
