import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

type Row = {
  code: string; name: string; brand: string; category: string; basePrice: number;
  sizes: [string, number][]; images: string[]; errors: string[]; season?: string; color?: string; exists?: boolean;
};

// 한글 경로를 Windows에서 안전하게 처리하기 위해 Buffer.from() 사용
async function safeMkdir(dir: string) {
  await fs.mkdir(Buffer.from(dir, "utf8"), { recursive: true });
}

async function safeRm(dir: string) {
  await fs.rm(Buffer.from(dir, "utf8"), { recursive: true, force: true });
}

async function safeCopyFile(src: string, dest: string) {
  await fs.copyFile(Buffer.from(src, "utf8"), Buffer.from(dest, "utf8"));
}

async function safeReaddir(dir: string): Promise<string[]> {
  try {
    const result = await fs.readdir(Buffer.from(dir, "utf8"));
    return result.map((r) => (Buffer.isBuffer(r) ? (r as Buffer).toString("utf8") : String(r)));
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  await db();
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const jobId = Number(body.jobId);
  const imageMode = ["replace", "append", "keep"].includes(String(body.imageMode))
    ? String(body.imageMode)
    : "replace";
  if (!jobId) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });

  const jobRes = await pool.query(
    "SELECT rows, job_dir, status FROM upload_jobs WHERE id = $1",
    [jobId]
  );
  const job = jobRes.rows[0];
  if (!job || job.status !== "preview") {
    return NextResponse.json({ error: "확인할 업로드 작업이 없습니다." }, { status: 404 });
  }

  const rows = (job.rows ?? []) as Row[];
  const storage = process.env.STORAGE_DIR || ".";
  const imagesRoot = path.join(storage, "images");
  const jobDir = String(job.job_dir ?? "");

  let created = 0;
  let updated = 0;
  const skipped = rows.filter((r) => r.errors.length > 0).length;
  let conflicts = 0;

  for (const r of rows) {
    if (r.errors.length > 0) continue;
    const old = await pool.query(
      "SELECT base_price, images FROM products WHERE code = $1",
      [r.code]
    ).then((res) => res.rows[0]);

    // 미리 볼 때는 새 상품이었는데 그 사이 같은 코드가 생겼다면 덮어쓰지 않고 건너뛴다
    if (!r.exists && old) {
      conflicts++;
      continue;
    }

    // 이미지 파일 처리 (한글 경로 포함)
    let finalImages: string[] = r.images;
    const targetDir = path.join(imagesRoot, r.code);
    try {
      const oldImages: string[] = (old?.images ?? []) as string[];
      if (old) {
        if (imageMode === "keep" && oldImages.length > 0) finalImages = oldImages;
        if (imageMode === "append") finalImages = Array.from(new Set([...oldImages, ...r.images]));
      }
      if (imageMode === "replace") {
        await safeRm(targetDir);
      }
      await safeMkdir(targetDir);

      // jobs 폴더에서 실제 파일 목록 읽기 (한글 폴더명 대응)
      const jobCodeDir = path.join(jobDir, r.code);
      const actualFiles = await safeReaddir(jobCodeDir);

      const writeNeeded = imageMode === "replace" || !old || (old.images ?? []).length === 0
        ? actualFiles
        : actualFiles.filter((f) => !(old.images as string[]).includes(f));

      const copiedFiles: string[] = [];
      for (const f of writeNeeded) {
        const src  = path.join(jobCodeDir, f);
        const dest = path.join(targetDir, f);
        try {
          await safeCopyFile(src, dest);
          copiedFiles.push(f);
        } catch {
          // 복사 실패 파일은 건너뜀
        }
      }

      // 최종 이미지 목록: 실제 복사된 파일로 갱신
      if (imageMode === "replace") {
        finalImages = copiedFiles;
      } else if (imageMode === "append") {
        finalImages = Array.from(new Set([...(old?.images ?? []), ...copiedFiles]));
      } else if (!old || (old.images ?? []).length === 0) {
        finalImages = copiedFiles;
      }
    } catch {
      // 폴더 오류가 있어도 상품 등록은 계속
      finalImages = [];
    }

    // 업로드한 브랜드는 브랜드 목록에도 자동 등록
    await pool.query("INSERT INTO brands (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [r.brand]);

    if (old) {
      const oldBase = old.base_price;
      await pool.query(
        `UPDATE products SET name=$1, brand=$2, category=$3, base_price=$4, sizes=$5, images=$6, season=$7, color=$8, visible=true WHERE code=$9`,
        [r.name, r.brand, r.category, r.basePrice, JSON.stringify(r.sizes), JSON.stringify(finalImages), r.season ?? "", r.color ?? "", r.code]
      );
      if (oldBase !== r.basePrice) {
        await pool.query(
          "INSERT INTO price_history (code, old_price, new_price, changed_by) VALUES ($1,$2,$3,$4)",
          [r.code, oldBase, r.basePrice, session.username]
        );
      }
      updated++;
    } else {
      await pool.query(
        `INSERT INTO products (code, name, brand, category, base_price, sizes, images, season, color)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [r.code, r.name, r.brand, r.category, r.basePrice, JSON.stringify(r.sizes), JSON.stringify(finalImages), r.season ?? "", r.color ?? ""]
      );
      created++;
    }
  }

  await pool.query("UPDATE upload_jobs SET status = 'done' WHERE id = $1", [jobId]);
  return NextResponse.json({ ok: true, created, updated, skipped: skipped + conflicts, conflicts });
}
