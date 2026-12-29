import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db, pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getFile } from "@/lib/storage";

export const maxDuration = 60;

// 주문서 엑셀: ?id=12  또는  ?id=12,13  또는  ?new=1 (신규 주문 전부). 주문 하나가 시트 하나다.
const MY_SHOP = "꼬마깜뽀";

function kst(d: Date | string) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(d));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const h = Number(g("hour")) % 24;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0");
  return {
    full: `${g("year")}. ${g("month")}. ${g("day")} ${ampm} ${h12}:${g("minute")}`,
    day: `${g("year")}. ${g("month")}. ${g("day")}`,
  };
}

const thin = { style: "thin" as const };
const box = { top: thin, left: thin, bottom: thin, right: thin };

export async function GET(req: Request) {
  await db();
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const url = new URL(req.url);
  let ids: number[] = [];
  if (url.searchParams.get("new")) {
    const r = await pool.query("SELECT id FROM orders WHERE status = '신규 주문' ORDER BY id");
    ids = r.rows.map((x) => x.id);
  } else {
    ids = (url.searchParams.get("id") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100);
  }
  if (!ids.length) return NextResponse.json({ error: "내려받을 주문이 없습니다." }, { status: 404 });

  const wb = new ExcelJS.Workbook();
  const imgCache = new Map<string, number | null>();

  async function imageId(code: string, first: string | undefined) {
    if (!first) return null;
    const k = `${code}/${first}`;
    if (imgCache.has(k)) return imgCache.get(k)!;
    let id: number | null = null;
    try {
      const f = await getFile(`images/${code}/${first}`);
      if (f) {
        const ext = /png/i.test(f.contentType) ? "png" : "jpeg";
        id = wb.addImage({ buffer: f.data as unknown as ExcelJS.Buffer, extension: ext });
      }
    } catch { /* 사진이 없으면 그림 없이 만든다 */ }
    imgCache.set(k, id);
    return id;
  }

  for (const oid of ids) {
    const o = (await pool.query(
      `SELECT o.*, m.username, m.company, m.phone, m.name AS member_name
       FROM orders o JOIN members m ON m.id = o.member_id WHERE o.id = $1`, [oid]
    )).rows[0];
    if (!o) continue;
    const items = (await pool.query(
      `SELECT oi.name, oi.size, oi.color, oi.qty, oi.unit_price, oi.code,
              p.images, p.sold_out, p.sold_out_sizes, p.sold_out_colors
       FROM order_items oi LEFT JOIN products p ON p.code = oi.code
       WHERE oi.order_id = $1 ORDER BY oi.id`, [oid]
    )).rows;

    const shop = o.company || o.member_name || o.username;
    const when = kst(o.created_at);
    const ws = wb.addWorksheet(`주문${oid}`);
    ws.columns = [
      { width: 22 }, { width: 11 }, { width: 14 }, { width: 16 }, { width: 38 },
      { width: 10 }, { width: 14 }, { width: 11 }, { width: 8 }, { width: 13 }, { width: 10 },
    ];

    ws.mergeCells("A1:K1");
    const title = ws.getCell("A1");
    title.value = `${shop} 주문서 (${when.day})`;
    title.font = { bold: true, size: 18 };
    title.alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 32;

    const meta: [string, string][] = [["주문일시", when.full], ["주문상태", o.status], ["우리 매장명", MY_SHOP]];
    meta.forEach(([label, val], i) => {
      const r = 3 + i;
      ws.getCell(`I${r}`).value = label;
      ws.mergeCells(`J${r}:K${r}`);
      ws.getCell(`J${r}`).value = val;
    });

    const head = ["주문일시", "주문상태", "상호", "휴대폰번호", "상품명", "품절여부", "옵션", "단가", "수량", "합계", "사진"];
    const hr = ws.getRow(7);
    head.forEach((h, i) => {
      const c = hr.getCell(i + 1);
      c.value = h; c.font = { bold: true }; c.border = box;
      c.alignment = { horizontal: "center", vertical: "middle" };
    });
    hr.height = 22;

    let row = 8;
    for (const it of items) {
      const soldOut =
        it.sold_out ||
        (Array.isArray(it.sold_out_sizes) && it.sold_out_sizes.includes(it.size)) ||
        (it.color && Array.isArray(it.sold_out_colors) && it.sold_out_colors.includes(it.color));
      const vals = [
        when.full, o.status, shop, o.phone, it.name, soldOut ? "품절" : "판매중",
        it.color ? `${it.color}/${it.size}` : it.size, it.unit_price, it.qty, it.unit_price * it.qty, "",
      ];
      const r = ws.getRow(row);
      vals.forEach((v, i) => {
        const c = r.getCell(i + 1);
        c.value = v as ExcelJS.CellValue;
        c.border = box;
        c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        if (i === 7 || i === 9) c.numFmt = "#,##0";
      });
      r.height = 54;
      const first = Array.isArray(it.images) ? (it.images[0] as string | undefined) : undefined;
      const imgId = await imageId(it.code, first);
      if (imgId !== null) ws.addImage(imgId, { tl: { col: 10.1, row: row - 1 + 0.1 }, ext: { width: 56, height: 56 } });
      row++;
    }

    const fee = Number(o.shipping_fee ?? 0);
    const sumItems = items.reduce((s, it) => s + it.unit_price * it.qty, 0);
    const lines: [string, string][] = [
      ["상품 합계", `${sumItems.toLocaleString("ko-KR")}원`],
      ["배송비", `${fee.toLocaleString("ko-KR")}원`],
      ["총 결제금액", `${(sumItems + fee).toLocaleString("ko-KR")}원`],
      ["배송방법", String(o.delivery_method || "")],
      ["결제방법", "계좌로 입금예정"],
      ["주문메모", items.map((it) => `[${it.name}]`).join(" ")],
    ];
    for (const [label, val] of lines) {
      ws.mergeCells(`A${row}:K${row}`);
      const c = ws.getCell(`A${row}`);
      c.value = `${label} : ${val}`;
      c.border = box;
      c.alignment = { vertical: "middle", indent: 1 };
      if (label === "총 결제금액") c.font = { bold: true };
      ws.getRow(row).height = 24;
      row++;
    }
    row++;
    ws.getCell(`A${row}`).value = "주소";
    ws.mergeCells(`B${row}:K${row}`);
    ws.getCell(`B${row}`).value = o.recv_addr || "";
    row++;
    ws.getCell(`A${row}`).value = "수령인";
    ws.mergeCells(`B${row}:K${row}`);
    ws.getCell(`B${row}`).value = o.recv_name || "";
    row++;
    ws.getCell(`A${row}`).value = "수령인 연락처";
    ws.mergeCells(`B${row}:K${row}`);
    ws.getCell(`B${row}`).value = o.recv_phone || "";
  }

  if (wb.worksheets.length === 0) return NextResponse.json({ error: "주문을 찾을 수 없습니다." }, { status: 404 });
  const buf = await wb.xlsx.writeBuffer();
  const name = ids.length === 1 ? `주문서_${ids[0]}.xlsx` : `주문서_${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}
