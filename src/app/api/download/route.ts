import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import AdmZip from "adm-zip";
import * as XLSX from "xlsx";
import { db, pool } from "@/lib/db";
import { getSession } from "@/lib/auth";

type P = { code: string; name: string; brand: string; base_price: number; sizes: [string, number][] };

export async function GET(req: Request) {
  await db();
  const session = await getSession();
  if (!session || !(session.status === "approved" || session.role === "admin")) {
    return NextResponse.json({ error: "승인된 도매 회원만 다운로드할 수 있습니다." }, { status: 403 });
  }

  const url = new URL(req.url);
  const codesParam = url.searchParams.get("codes") ?? "";
  const brand = url.searchParams.get("brand") ?? "";
  const includeExcel = url.searchParams.get("excel") === "1";

  let rows: P[] = [];
  if (codesParam) {
    const codes = codesParam.split(",").map((c) => c.trim()).filter(Boolean);
    rows = (
      await pool.query(
        "SELECT code, name, brand, base_price, sizes FROM products WHERE visible AND code = ANY($1) ORDER BY code",
        [codes]
      )
    ).rows as unknown as P[];
  } else if (brand) {
    rows = (
      await pool.query(
        "SELECT code, name, brand, base_price, sizes FROM products WHERE visible AND brand = $1 ORDER BY code",
        [brand]
      )
    ).rows as unknown as P[];
  } else {
    rows = (
      await pool.query("SELECT code, name, brand, base_price, sizes FROM products WHERE visible ORDER BY code LIMIT 500")
    ).rows as unknown as P[];
  }
  if (!rows.length) {
    return NextResponse.json({ error: "다운로드할 상품이 없습니다." }, { status: 404 });
  }

  const zip = new AdmZip();
  const root = path.join(process.env.STORAGE_DIR || ".", "images");

  for (const p of rows) {
    try {
      const files = await fs.readdir(path.join(root, p.code));
      for (const f of files) {
        const buf = await fs.readFile(path.join(root, p.code, f));
        zip.addFile(`${p.code}/${f}`, buf);
      }
    } catch {
      // 이미지 없는 상품은 폴더만 추가해 표시
      zip.addFile(`${p.code}/이미지없음.txt`, Buffer.from("이 상품에는 등록된 이미지가 없습니다.", "utf8"));
    }
  }

  if (includeExcel) {
    const sizeNames: string[] = [];
    for (const p of rows) for (const [s] of p.sizes ?? []) if (!sizeNames.includes(s)) sizeNames.push(s);
    const aoa: (string | number)[][] = [["상품코드", "상품명", "브랜드", "기본 도매가", ...sizeNames]];
    for (const p of rows) {
      aoa.push([p.code, p.name, p.brand, p.base_price, ...sizeNames.map((s) => p.sizes.find((x) => x[0] === s)?.[1] ?? 0)]);
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "단가표");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    zip.addFile("단가표.xlsx", buf);
  }

  const label = brand ? `${brand}_상품이미지` : codesParam ? `${codesParam.split(",")[0]}_상품이미지` : "상품이미지";
  return new Response(new Uint8Array(zip.toBuffer()), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(label)}.zip`,
    },
  });
}
