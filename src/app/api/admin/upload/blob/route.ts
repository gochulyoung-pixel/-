import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { usingBlob, usingR2, presignUpload } from "@/lib/storage";

const NO_ADMIN = { error: "관리자 권한이 필요합니다." };

// 업로드 화면이 큰 ZIP 을 사진 보관함으로 바로 올려야 하는지 묻는다
export async function GET() {
  await db();
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  return NextResponse.json({ blob: usingBlob() || usingR2(), r2: usingR2() });
}

// 관리자 브라우저가 ZIP 을 사진 보관함에 직접 올릴 수 있게 잠깐 쓰는 열쇠를 준다
export async function POST(req: Request) {
  await db();
  if (!usingBlob() && !usingR2()) return NextResponse.json({ error: "사진 보관함이 설정되지 않았습니다." }, { status: 400 });
  if (!(await requireAdmin())) return NextResponse.json(NO_ADMIN, { status: 403 });
  if (usingR2()) {
    const b = (await req.json().catch(() => null)) as { pathname?: string } | null;
    const p = String(b?.pathname ?? "");
    if (!/^uploads\/[A-Za-z0-9_-]+\.zip$/.test(p)) return NextResponse.json({ error: "잘못된 파일 이름" }, { status: 400 });
    return NextResponse.json({ url: await presignUpload(p, "application/zip") });
  }
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
  if (!body || body.type !== "blob.generate-client-token") {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^uploads\/[A-Za-z0-9_-]+\.zip$/.test(pathname)) throw new Error("잘못된 파일 이름");
        return {
          allowedContentTypes: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
          maximumSizeInBytes: 1024 * 1024 * 1024, // 1GB
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "업로드 준비에 실패했습니다." }, { status: 400 });
  }
}
