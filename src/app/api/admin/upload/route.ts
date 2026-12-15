import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import AdmZip from "adm-zip";
import * as XLSX from "xlsx";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { classifyCategory } from "@/lib/category";
import { detectSeason, withSeasonPrefix } from "@/lib/season";
import { parseSizeCell } from "@/lib/sizes";
import { splitColors } from "@/lib/colors";

const IMG_EXT = /\.(jpe?g|png|webp|gif)$/i;
const MAX_ENTRIES = 5000;
const MAX_UNCOMPRESSED = 1_500_000_000;

function clean(part: string) {
  return part.trim().replace(/[^0-9A-Za-z가-힣._-]/g, "_").replace(/^\.+/, "_");
}

/** 상품코드용: 한글은 URL 인코딩 오류가 발생하므로 영문+숫자+_만 허용 */
function cleanCode(part: string) {
  // 한글 제거, 영문/숫자/_만 남김
  return part.trim()
    .replace(/[^0-9A-Za-z_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30) || "ITEM";
}

/** 한글이 포함된 경로를 Windows에서 안전하게 쓰기 위해 Buffer로 변환 */
function toSafePath(...parts: string[]): string {
  return path.join(...parts);
}

async function safeMkdir(dir: string) {
  await fs.mkdir(Buffer.from(dir), { recursive: true });
}

async function safeWriteFile(filePath: string, data: Buffer) {
  await fs.writeFile(Buffer.from(filePath), data);
}

async function safeCopyFile(src: string, dest: string) {
  await fs.copyFile(Buffer.from(src), Buffer.from(dest));
}

async function safeRm(dir: string) {
  await fs.rm(Buffer.from(dir), { recursive: true, force: true });
}

async function safeReaddir(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(Buffer.from(dir)) as unknown as string[];
  } catch {
    return [];
  }
}

function num(v: unknown) {
  const s = String(v ?? "").replace(/[^0-9-]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function numKorean(v: unknown): number {
  // "22,000" 또는 "22000" → 22000
  const s = String(v ?? "").replace(/,/g, "").trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}



type Row = {
  code: string; name: string; brand: string; category: string; basePrice: number;
  sizes: [string, number][]; images: string[]; errors: string[]; exists: boolean; season: string; color: string;
};

export async function POST(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("zip");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "ZIP 파일을 선택하세요." }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  let zip: AdmZip;
  try {
    zip = new AdmZip(buf);
  } catch {
    return NextResponse.json({ error: "압축파일을 열 수 없습니다." }, { status: 400 });
  }

  const entries = zip.getEntries().filter((e) => !e.isDirectory);
  if (entries.length > MAX_ENTRIES) {
    return NextResponse.json({ error: "압축파일 항목이 너무 많습니다." }, { status: 400 });
  }
  const totalSize = entries.reduce((sum, e) => sum + (e.header.size ?? 0), 0);
  if (totalSize > MAX_UNCOMPRESSED) {
    return NextResponse.json({ error: "압축 해제 크기가 너무 큽니다." }, { status: 400 });
  }

  const excelEntry =
    entries.find((e) => /\.xlsx$/i.test(e.entryName) && e.entryName.includes("단가")) ??
    entries.find((e) => /\.xlsx$/i.test(e.entryName));
  if (!excelEntry) {
    return NextResponse.json({ error: "단가표(.xlsx) 파일을 찾을 수 없습니다." }, { status: 400 });
  }

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(excelEntry.getData(), { type: "buffer" });
  } catch {
    return NextResponse.json({ error: "엑셀 파일을 읽을 수 없습니다." }, { status: 400 });
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false });

  // 제목 칸의 띄어쓰기는 모두 없애고 비교한다. ("색 상" -> "색상", "사 이 즈" -> "사이즈")
  const header = (grid[0] ?? []).map((h) => String(h ?? "").replace(/\s+/g, ""));
  const findCol = (needle: string) => header.findIndex((h) => h.includes(needle));
  const codeCol   = findCol("상품코드");
  const nameCol   = findCol("상품명");
  const brandCol  = findCol("브랜드");
  const colorCol  = [findCol("색상"), findCol("컬러"), header.findIndex((h) => /^colou?rs?$/i.test(h))].find((i) => i >= 0) ?? -1;
  const seasonCol = findCol("시즌") >= 0 ? findCol("시즌") : findCol("계절");
  // 파일 이름에 적힌 계절 (예: 꼬마깜뽀_2027겨울신상.zip -> 겨울)
  const fileSeason = detectSeason(file.name);
  const categoryCol = findCol("카테고리");
  // 도매가 / 소매가 열
  const wholesaleCol = header.findIndex((h) => h.includes("도매가") || h.includes("기본가") || h === "기본");
  const retailCol    = header.findIndex((h) => h.includes("소매가"));
  // 사이즈 열: "사이즈" 헤더 하나 또는 개별 사이즈 열들
  const sizeOneCol = findCol("사이즈");   // 통합 사이즈 셀 형식
  const baseCol = wholesaleCol;

  if (codeCol < 0 && nameCol < 0) {
    // 헤더가 없는 경우: 브랜드명이 첫 열인 형식 (이미지의 엑셀 형식)
    // 브랜드명 | 상품명 | 색상 | 도매가 | 소매가 | 사이즈
    // 첫 행을 헤더로 쓰되, 열 위치를 직접 지정
  }

  // 이미지의 엑셀 형식: 브랜드명(0) 상품명(1) 색상(2) 도매가(3) 소매가(4) 사이즈(5)
  // 상품코드 열이 없을 수 있음 → 브랜드+상품명으로 코드 자동 생성
  const isNewFormat = wholesaleCol < 0 || (codeCol < 0 && nameCol >= 0);

  // 열 위치 최종 결정
  const effectiveBrandCol  = brandCol  >= 0 ? brandCol  : 0;
  const effectiveNameCol   = nameCol   >= 0 ? nameCol   : 1;
  const effectiveColorCol  = colorCol  >= 0 ? colorCol  : 2;
  let effectiveWholesaleCol = wholesaleCol >= 0 ? wholesaleCol : 3;
  let effectiveSizeCol      = sizeOneCol   >= 0 ? sizeOneCol   : 5;

  // 헤더 행에서 열 위치를 못 찾으면 열 이름으로 재탐색
  if (wholesaleCol < 0) {
    // 모든 열 중 숫자가 많이 들어 있고 "도매" 느낌이 나는 열 추정
    for (let ci = 0; ci < header.length; ci++) {
      if (header[ci].includes("도매")) { effectiveWholesaleCol = ci; break; }
    }
  }
  if (sizeOneCol < 0) {
    for (let ci = header.length - 1; ci >= 0; ci--) {
      if (header[ci].includes("사이즈") || /\d+\/\d+/.test(String(grid[1]?.[ci] ?? ""))) {
        effectiveSizeCol = ci; break;
      }
    }
  }

  const sizeCols = header
    .map((h, i) => ({ h, i }))
    .filter(({ h, i }) =>
      h &&
      !["상품코드","상품명","브랜드","브랜드명","색상","도매가","소매가","기본가","카테고리","사이즈","시즌","계절","판매가","비고","메모","컬러"].some((k) => h.includes(k)) &&
      ![codeCol, nameCol, brandCol, colorCol, retailCol, categoryCol, wholesaleCol, sizeOneCol, seasonCol].includes(i)
    );

  // 이미지 폴더 정리: 원본 폴더명 그대로 보존 (한글 포함)
  // imgFolderFiles: 원본폴더명 → 파일목록
  // imgFolderData:  원본폴더명 → { 파일명 → Buffer }
  const imgFolderFiles = new Map<string, string[]>();
  const imgFolderData  = new Map<string, Map<string, Buffer>>();
  for (const e of entries) {
    if (!IMG_EXT.test(e.entryName)) continue;
    const segs = e.entryName.replace(/\\/g, "/").split("/").filter(Boolean);
    if (segs.length < 2) continue;
    // 원본 폴더명은 clean() 없이 그대로 사용
    const folderName = segs[segs.length - 2];
    const fileName   = segs[segs.length - 1];
    if (!folderName || !fileName) continue;
    if (!imgFolderFiles.has(folderName)) imgFolderFiles.set(folderName, []);
    if (!imgFolderData.has(folderName))  imgFolderData.set(folderName, new Map());
    imgFolderFiles.get(folderName)!.push(fileName);
    imgFolderData.get(folderName)!.set(fileName, e.getData());
  }

  // 작업 폴더 준비
  const job = await pool.query(
    "INSERT INTO upload_jobs (status, rows) VALUES ('preview','[]') RETURNING id"
  );
  const jobId = job.rows[0].id;
  const storage = process.env.STORAGE_DIR || ".";
  const jobDir = path.join(storage, "jobs", String(jobId));
  await safeMkdir(jobDir);

  // imgFolderFiles 의 모든 원본 폴더명을 소문자·공백제거한 키로 빠른 조회용 맵 생성
  // 나중에 상품명으로 매칭할 때 사용
  function normKey(s: string) {
    return s.toLowerCase().replace(/\s+/g, "").replace(/[()（）]/g, "");
  }
  const folderByNorm = new Map<string, string>(); // normKey → 원본폴더명
  for (const [folder] of imgFolderFiles) {
    folderByNorm.set(normKey(folder), folder);
  }

  // 이미 등록된 상품. 엑셀에 상품코드가 없으면 "같은 브랜드 + 같은 이름"으로 같은 상품인지 알아본다.
  const existing = (await pool.query("SELECT code, name, brand FROM products")).rows as {
    code: string; name: string; brand: string;
  }[];
  const existsSet = new Set<string>(existing.map((r) => r.code));
  const codeByName = new Map<string, string>(existing.map((r) => [`${r.brand}|${r.name}`, r.code]));
  // 새 상품의 코드는 P001, P002 … 중 아직 안 쓴 번호로 정한다 (다른 상품을 덮어쓰지 않도록)
  let nextNum = 1 + existing.reduce((m, r) => {
    const g = /^P(\d+)$/.exec(r.code);
    return g ? Math.max(m, Number(g[1])) : m;
  }, 0);

  const rows: Row[] = [];
  const seen = new Set<string>();

  for (let i = 1; i < grid.length; i++) {
    const row = grid[i] ?? [];
    const rawName  = String(row[effectiveNameCol]  ?? "").trim();
    const rawBrand = String(row[effectiveBrandCol] ?? "").trim();
    const rawCode  = codeCol >= 0 ? String(row[codeCol] ?? "").trim() : "";
    if (!rawName && !rawBrand) continue;

    // 계절: 엑셀 시즌 열이 있으면 그것, 없으면 ZIP 파일 이름에서 찾은 계절
    const season = (seasonCol >= 0 ? detectSeason(String(row[seasonCol] ?? "")) : "") || fileSeason;
    const displayName = withSeasonPrefix(rawName, season);

    // 상품코드: 엑셀에 있으면 그것. 없으면 같은 브랜드·같은 이름의 기존 상품 코드, 그것도 없으면 새 번호
    let code: string;
    if (rawCode) {
      code = cleanCode(rawCode);
    } else {
      const key = `${rawBrand}|${displayName}`;
      const known = codeByName.get(key);
      if (known) {
        code = known;
      } else {
        code = `P${String(nextNum++).padStart(3, "0")}`;
        codeByName.set(key, code);
      }
    }
    const errors: string[] = [];
    if (!rawName) errors.push("상품명 없음");
    if (seen.has(code)) errors.push("중복 코드");
    seen.add(code);

    // 도매가
    const baseRaw   = numKorean(row[effectiveWholesaleCol]);
    const basePrice = Number.isFinite(baseRaw) && baseRaw > 0 ? baseRaw : 0;
    if (!basePrice) errors.push("기본 도매가 오류");

    // 사이즈
    const sizes: [string, number][] = [];
    const rawSizeCell = String(row[effectiveSizeCol] ?? "").trim();
    if (rawSizeCell) {
      const parsed = parseSizeCell(rawSizeCell);
      if (parsed) sizes.push(...parsed);
      else errors.push("사이즈 형식 오류");
    }
    if (!sizes.length) {
      for (const { h, i: ci } of sizeCols) {
        const extra = num(row[ci]);
        sizes.push([h, Number.isFinite(extra) ? Math.max(0, extra) : 0]);
      }
    }
    if (!sizes.length) errors.push("사이즈 정보 없음");

    // 색상
    // "브릭/올리브/옐로우" 처럼 / 로 나눈 색상을 하나씩 구분해 정리한다. 색상은 이름에 붙이지 않고
    // 색상 칸에 따로 저장한다 (주문할 때 색상을 하나씩 고르게 하기 위해)
    const color = colorCol >= 0 ? splitColors(String(row[colorCol] ?? "")).join("/") : "";

    // 이미지 폴더 매칭: 상품코드 > 상품명 > 상품명(색상 제외) 순으로 시도
    const matchKeys = [
      rawCode,                            // 상품코드 그대로
      rawName,                            // 상품명 그대로
      `${rawName}_${color}`,              // 상품명_색상
      rawName.replace(/\s+/g, ""),        // 공백 제거
    ].filter(Boolean);

    let matchedFolder: string | undefined;
    for (const key of matchKeys) {
      const nk = normKey(key);
      if (folderByNorm.has(nk)) { matchedFolder = folderByNorm.get(nk); break; }
    }

    // 매칭된 폴더의 파일을 jobDir/code/ 아래에 저장 (confirm이 코드명으로 찾을 수 있게)
    const images: string[] = [];
    if (matchedFolder) {
      const files = (imgFolderFiles.get(matchedFolder) ?? []).sort();
      await safeMkdir(path.join(jobDir, code));
      for (const f of files.slice(0, 50)) {
        const data = imgFolderData.get(matchedFolder)?.get(f);
        if (data) {
          await safeWriteFile(path.join(jobDir, code, f), data);
          images.push(f);
        }
      }
    }

    rows.push({
      code,
      name: displayName,
      brand: rawBrand || "미지정",
      category:
        (categoryCol >= 0 ? String(row[categoryCol] ?? "").trim() : "") || classifyCategory(rawName),
      basePrice,
      sizes,
      images,
      errors,
      exists: existsSet.has(code),
      season,
      color,
    });
  }

  await pool.query("UPDATE upload_jobs SET rows = $1, job_dir = $2 WHERE id = $3", [
    JSON.stringify(rows),
    jobDir,
    jobId,
  ]);

  const valid = rows.filter((r) => r.errors.length === 0).length;
  return NextResponse.json({
    jobId,
    season: fileSeason,
    total: rows.length,
    valid,
    errorCount: rows.length - valid,
    rows,
  });
}
