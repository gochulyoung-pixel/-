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
      // 사진을 바꾸거나 지우면 5분 안에 반영되도록 짧게 저장한다
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
