import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseSizeCell } from "@/lib/sizes";
import { classifyCategory } from "@/lib/category";
import { detectSeason, withSeasonPrefix } from "@/lib/season";

const MAX_FILES = 20;
const MAX_BYTES = 10 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
};

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

// 사진 파일 맨 앞 글자로 진짜 이미지인지 확인
function sniff(buf: Buffer): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(1, 4).toString("ascii") === "PNG") return "png";
  if (buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (buf.length > 6 && buf.subarray(0, 3).toString("ascii") === "GIF") return "gif";
  return null;
}

export async function POST(req: Request) {
  await db();
  const session = await requireAdmin();
  if (!session) return bad("관리자 권한이 필요합니다.", 403);

  const form = await req.formData().catch(() => null);
  if (!form) return bad("입력을 읽을 수 없습니다.");
  const text = (k: string) => String(form.get(k) ?? "").trim();

  const brand = text("brand");
  const baseName = text("name");
  const color = text("color").slice(0, 100);
  const season = detectSeason(text("season"));
  const price = Math.floor(Number(text("basePrice").replace(/,/g, "")));
  const stock = text("stock") === "" ? 100 : Math.floor(Number(text("stock")));
  const sizes = parseSizeCell(text("sizes"));

  if (!brand) return bad("브랜드를 입력하세요.");
  if (!baseName) return bad("상품명을 입력하세요.");
  if (!Number.isFinite(price) || price <= 0) return bad("도매가는 0보다 큰 숫자로 입력하세요.");
  if (!sizes) return bad("사이즈를 입력하세요. 예) S/M/L/XL/JS(+2000) 또는 FREE");
  if (!Number.isFinite(stock) || stock < 0 || stock > 1_000_000) return bad("수량은 0 이상의 숫자로 입력하세요.");

  const category = text("category") || classifyCategory(baseName);
  const name = withSeasonPrefix(baseName, season);

  // 상품코드: 직접 입력하면 그대로(영문·숫자만), 비우면 P001, P002 … 순서로 자동
  let code = text("code");
  if (code) {
    if (!/^[A-Za-z0-9_-]{1,30}$/.test(code)) return bad("상품코드는 영문·숫자·_·- 만 쓸 수 있습니다.");
    const dup = await pool.query("SELECT 1 FROM products WHERE code = $1", [code]);
    if (dup.rowCount) return bad("이미 있는 상품코드입니다.", 409);
  } else {
    const r = await pool.query(
      "SELECT COALESCE(MAX(substring(code from '^P([0-9]+)$')::int), 0) + 1 AS n FROM products WHERE code ~ '^P[0-9]+$'"
    );
    code = "P" + String(r.rows[0].n).padStart(3, "0");
  }

  // 사진 확인 후 저장
  const files = form.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return bad(`사진은 ${MAX_FILES}장까지 올릴 수 있습니다.`);
  const saved: { name: string; data: Buffer }[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (f.size > MAX_BYTES) return bad(`${f.name}: 사진은 한 장에 10MB까지입니다.`);
    const buf = Buffer.from(await f.arrayBuffer());
    const ext = sniff(buf) ?? EXT_BY_TYPE[f.type];
    if (!ext || !sniff(buf)) return bad(`${f.name}: 사진 파일(JPG, PNG, WEBP, GIF)이 아닙니다.`);
    saved.push({ name: `${String(i + 1).padStart(2, "0")}.${ext}`, data: buf });
  }

  const dir = path.join(process.env.STORAGE_DIR || ".", "images", code);
  if (saved.length) {
    await fs.mkdir(dir, { recursive: true });
    for (const s of saved) await fs.writeFile(path.join(dir, s.name), s.data);
  }

  try {
    await pool.query(
      `INSERT INTO products (code, name, brand, category, color, season, base_price, sizes, images, stock, sold_out)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [code, name, brand, category, color, season, price, JSON.stringify(sizes),
       JSON.stringify(saved.map((s) => s.name)), stock, stock <= 0]
    );
    await pool.query("INSERT INTO brands (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [brand]);
  } catch (e) {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    return bad("등록에 실패했습니다. 상품코드가 겹치는지 확인하세요.", 500);
  }
  return NextResponse.json({ ok: true, code, name, images: saved.length });
}
