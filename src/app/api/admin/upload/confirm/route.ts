import { NextResponse } from "next/server";
import AdmZip from "adm-zip";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { contentTypeOf, deleteFile, deleteFolder, getFile, putFile } from "@/lib/storage";
import { imagesByFolder } from "@/lib/zipimages";
import { notifyNewProducts } from "@/lib/push";

// Vercel 에서 사진을 많이 저장할 시간 (무료 요금제 최대 5분)
export const maxDuration = 300;

type Row = {
  code: string; name: string; brand: string; category: string; basePrice: number;
  sizes: [string, number][]; images: string[]; errors: string[]; season?: string; color?: string;
  exists?: boolean; folder?: string;
};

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

  // 같은 작업을 두 번 등록하지 않도록 먼저 「처리 중」으로 바꾼다
  const claim = await pool.query(
    "UPDATE upload_jobs SET status = 'saving' WHERE id = $1 AND (status = 'preview' OR (status = 'saving' AND created_at < now() - interval '6 minutes')) RETURNING rows, job_dir",
    [jobId]
  );
  const job = claim.rows[0];
  if (!job) {
    return NextResponse.json({ error: "확인할 업로드 작업이 없습니다. 이미 등록했거나 다시 올려야 합니다." }, { status: 404 });
  }
  const rows = (job.rows ?? []) as Row[];
  const zipKey = String(job.job_dir ?? "");

  // 미리보기 때 저장해 둔 ZIP 에서 사진을 꺼낸다
  let folders = new Map<string, Map<string, AdmZip.IZipEntry>>();
  if (rows.some((r) => r.errors.length === 0 && r.images.length > 0)) {
    const z = /\.zip$/i.test(zipKey) ? await getFile(zipKey) : null;
    if (!z) {
      await pool.query("UPDATE upload_jobs SET status = 'preview' WHERE id = $1", [jobId]);
      return NextResponse.json({ error: "올린 ZIP 파일을 찾을 수 없습니다. ZIP 을 다시 올려 주세요." }, { status: 400 });
    }
    folders = imagesByFolder(new AdmZip(z.data));
  }

  let created = 0;
  let updated = 0;
  let photoFails = 0;
  const skipped = rows.filter((r) => r.errors.length > 0).length;
  let conflicts = 0;

  try {
    for (const r of rows) {
      if (r.errors.length > 0) continue;
      const old = (await pool.query("SELECT base_price, images FROM products WHERE code = $1", [r.code])).rows[0];

      // 미리 볼 때는 새 상품이었는데 그 사이 같은 코드가 생겼다면 덮어쓰지 않고 건너뛴다
      if (!r.exists && old) {
        conflicts++;
        continue;
      }

      // 사진: ZIP 에 이 상품 사진이 있을 때만 바꾼다. (없으면 기존 사진을 그대로 둔다)
      const oldImages: string[] = (old?.images ?? []) as string[];
      const entries = folders.get(r.folder ?? "");
      const newNames = r.images.filter((n) => entries?.has(n));
      let finalImages = oldImages;
      if (newNames.length > 0) {
        let toWrite = newNames;
        if (old && imageMode === "keep" && oldImages.length > 0) toWrite = [];
        else if (old && imageMode === "append") toWrite = newNames.filter((n) => !oldImages.includes(n));
        else if (old && imageMode === "replace") await deleteFolder(`images/${r.code}`);

        // 사진을 한 장씩 올리면 느려서 5분을 넘기므로, 8장씩 동시에 올린다
        const ok = new Set<string>();
        let next = 0;
        const worker = async () => {
          while (next < toWrite.length) {
            const n = toWrite[next++];
            try {
              await putFile(`images/${r.code}/${n}`, entries!.get(n)!.getData(), contentTypeOf(n));
              ok.add(n);
            } catch {
              photoFails++;
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(8, toWrite.length) }, worker));
        const written = toWrite.filter((n) => ok.has(n)); // 원래 순서 유지
        if (!old || imageMode === "replace") finalImages = written;
        else if (imageMode === "append") finalImages = Array.from(new Set([...oldImages, ...written]));
        else finalImages = oldImages.length > 0 ? oldImages : written; // keep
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
  } catch (e) {
    // 중간에 멈추면 다시 등록할 수 있게 되돌린다 (이미 등록된 상품은 다음 등록 때 「갱신」된다)
    await pool.query("UPDATE upload_jobs SET status = 'preview' WHERE id = $1", [jobId]);
    console.error("upload confirm failed", e);
    return NextResponse.json({ error: `등록 중 오류가 났습니다. 등록된 ${created + updated}개는 저장됐습니다. 다시 눌러 주세요.` }, { status: 500 });
  }

  await pool.query("UPDATE upload_jobs SET status = 'done' WHERE id = $1", [jobId]);
  if (/\.zip$/i.test(zipKey)) await deleteFile(zipKey); // 다 쓴 ZIP 은 지운다
  // 새 상품이 있으면 알림을 신청한 사람들에게 신상 알림을 보낸다 (실패해도 등록은 그대로 성공)
  let pushed = 0;
  if (created > 0) {
    try { pushed = (await notifyNewProducts(created)).sent; } catch (e) { console.error("push failed", e); }
  }
  return NextResponse.json({ ok: true, created, updated, skipped: skipped + conflicts, conflicts, photoFails, pushed });
}
