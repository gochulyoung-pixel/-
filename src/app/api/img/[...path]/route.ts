import { getFile, key } from "@/lib/storage";

// 상품 사진 보여 주기: /api/img/<상품코드>/<파일이름>
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segs } = await params;
  if (!segs || segs.length !== 2) return new Response("not found", { status: 404 });

  let k: string;
  try {
    k = key("images", segs[0], segs[1]);
  } catch {
    return new Response("not found", { status: 404 });
  }
  const f = await getFile(k);
  if (!f) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.contentType,
      // 사진은 1일 동안 저장해 두고 빨리 보여 준다. 바뀐 사진은 하루 안에 반영된다
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
