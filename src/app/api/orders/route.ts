import { NextResponse } from "next/server";
import { db, pool } from "@/lib/db";
import { requireApproved } from "@/lib/auth";
import { splitColors } from "@/lib/colors";
import { isDeliveryMethod, shippingFee } from "@/lib/shipping";

function bad(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(req: Request) {
  await db();
  const session = await requireApproved();
  if (!session) {
    return NextResponse.json({ error: "승인된 도매 회원만 주문할 수 있습니다." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const items: { code: string; size: string; color?: string; qty: number }[] = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return bad("주문할 상품이 없습니다.");

  // 배송 방법: 사입삼촌픽업 / 직접픽업 / 택배발송
  const d = body.delivery ?? {};
  if (!isDeliveryMethod(d.method)) return bad("배송 방법을 선택해 주세요.");
  const method = String(d.method);
  const recvName = String(d.name ?? "").trim().slice(0, 40);
  const recvPhone = String(d.phone ?? "").trim().slice(0, 30);
  const recvAddr = String(d.addr ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (method === "택배발송") {
    if (!recvName) return bad("받는 분 이름을 입력해 주세요.");
    const pd = recvPhone.replace(/\D/g, "");
    if (pd.length < 9 || pd.length > 11) return bad("받는 분 연락처를 정확히 입력해 주세요.");
    if (recvAddr.length < 5) return bad("배송 주소를 입력해 주세요.");
  }
  // 배송비는 서버에서 정한다 (택배발송 4,000원, 제주도 주소 7,000원)
  const shipping = shippingFee(method, recvAddr);

  const lines: { code: string; name: string; size: string; color: string; qty: number; unit: number }[] = [];
  for (const it of items) {
    const qty = Math.max(1, Number(it.qty) || 1);
    const res = await pool.query(
      "SELECT code, name, base_price, sizes, color, sold_out, sold_out_sizes, sold_out_colors, sold_out_options FROM products WHERE code = $1 AND visible",
      [String(it.code)]
    );
    const p = res.rows[0];
    if (!p) return bad(`상품 ${it.code} 이(가) 없습니다.`);
    if (p.sold_out) return bad(`${p.name} 은(는) 품절입니다.`);

    // 사이즈: 있는 사이즈여야 하고, 품절이면 안 된다
    const size = String(it.size ?? "");
    const sizes: [string, number][] = p.sizes ?? [];
    const found = sizes.find((s) => s[0] === size);
    if (!found) return bad(`${p.name}: 「${size}」 사이즈가 없습니다. 장바구니에서 지우고 다시 담아 주세요.`);
    if ((p.sold_out_sizes as string[]).includes(size)) return bad(`${p.name}: ${size} 사이즈는 품절입니다.`);

    // 색상: 색상이 있는 상품이면 골라야 하고, 품절이면 안 된다
    const colors = splitColors(p.color);
    let color = "";
    if (colors.length) {
      color = String(it.color ?? "");
      if (!colors.includes(color)) return bad(`${p.name}: 색상을 선택해 주세요. 장바구니에서 지우고 다시 담아 주세요.`);
      if ((p.sold_out_colors as string[]).includes(color)) return bad(`${p.name}: ${color} 색상은 품절입니다.`);
    }
    // 색상 + 사이즈 조합 품절 (예: 남아 / M)
    if ((p.sold_out_options as string[]).includes(`${color}|${size}`)) {
      return bad(`${p.name}: ${color ? `${color} / ` : ""}${size} 옵션은 품절입니다.`);
    }
    lines.push({ code: p.code, name: p.name, size, color, qty, unit: p.base_price + found[1] });
  }

  const total = lines.reduce((sum, l) => sum + l.unit * l.qty, 0);
  const isParcel = method === "택배발송";
  const order = await pool.query(
    `INSERT INTO orders (member_id, status, total, delivery_method, shipping_fee, recv_name, recv_phone, recv_addr)
     VALUES ($1,'신규 주문',$2,$3,$4,$5,$6,$7) RETURNING id`,
    [session.id, total, method, shipping, isParcel ? recvName : "", isParcel ? recvPhone : "", isParcel ? recvAddr : ""]
  );
  const orderId = order.rows[0].id;
  for (const l of lines) {
    await pool.query(
      "INSERT INTO order_items (order_id, code, name, size, color, qty, unit_price) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [orderId, l.code, l.name, l.size, l.color, l.qty, l.unit]
    );
    await pool.query(
      "UPDATE products SET stock = GREATEST(stock - $1, 0), sold_out = (stock - $1 <= 0) WHERE code = $2",
      [l.qty, l.code]
    );
  }
  return NextResponse.json({ ok: true, orderId, total, shipping, grandTotal: total + shipping, method });
}
