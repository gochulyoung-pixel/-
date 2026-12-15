"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CART_KEY, cartCount, notifyCart } from "@/lib/cart";

type Size = [string, number];

export default function AddToCart({
  code, name, basePrice, sizes, colors, soldOutSizes, soldOutColors, approved, soldOut,
}: {
  code: string; name: string; basePrice: number; sizes: Size[];
  colors: string[]; soldOutSizes: string[]; soldOutColors: string[];
  approved: boolean; soldOut: boolean;
}) {
  const router = useRouter();
  const firstSize = sizes.find(([s]) => !soldOutSizes.includes(s))?.[0] ?? "";
  const availColors = colors.filter((c) => !soldOutColors.includes(c));
  const [size, setSize] = useState<string>(firstSize);
  // 색상이 하나뿐이면 미리 골라 두고, 여러 개면 손님이 직접 고른다 (다른 색이 실수로 주문되는 것을 막는다)
  const [color, setColor] = useState<string>(availColors.length === 1 ? availColors[0] : "");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");

  const unit = basePrice + (sizes.find((s) => s[0] === size)?.[1] ?? 0);
  const noSize = !firstSize;
  const noColor = colors.length > 0 && availColors.length === 0;

  function add(): boolean {
    if (colors.length > 0 && !color) {
      setMsg("색상을 선택해 주세요.");
      return false;
    }
    try {
      const raw = localStorage.getItem("kk_cart");
      const cart = raw ? JSON.parse(raw) : [];
      cart.push({ code, name, size, color, qty, unitPrice: unit });
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
      notifyCart();
      setMsg(`장바구니에 담았습니다. (${size}${color ? ` · ${color}` : ""} · ${qty}개) 장바구니에 모두 ${cartCount()}개가 담겨 있습니다. 다른 색상이나 사이즈도 이어서 담을 수 있습니다.`);
      return true;
    } catch {
      setMsg("담기에 실패했습니다.");
      return false;
    }
  }

  if (!approved) {
    return (
      <div className="rounded-2xl border border-brand-cream bg-white p-4 text-sm text-brand-muted">
        도매 가격 표시와 주문은 승인된 도매 회원만 가능합니다.
        <a href="/signup" className="mt-3 inline-block rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">
          도매 회원가입 하기
        </a>
      </div>
    );
  }

  if (soldOut || noSize || noColor) {
    return <p className="rounded-2xl border border-brand-cream bg-white p-4 text-sm text-brand-muted">
      {soldOut ? "품절된 상품입니다." : "선택할 수 있는 옵션이 모두 품절입니다."}
    </p>;
  }

  const chip = (selected: boolean, disabled: boolean) =>
    `rounded-full px-4 py-1.5 text-xs font-bold ${
      disabled ? "cursor-not-allowed border border-brand-cream bg-brand-cream/40 text-brand-muted line-through"
      : selected ? "bg-brand-coral text-white" : "border border-brand-cream text-brand-charcoal"}`;

  return (
    <div className="rounded-2xl border border-brand-cream bg-white p-4">
      <p className="text-xs font-semibold text-brand-muted">사이즈</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {sizes.map(([s]) => {
          const out = soldOutSizes.includes(s);
          return (
            <button key={s} type="button" disabled={out} onClick={() => setSize(s)} className={chip(size === s, out)}>
              {s}{out ? " (품절)" : ""}
            </button>
          );
        })}
      </div>

      {colors.length > 0 && (
        <>
          <p className="mt-3 text-xs font-semibold text-brand-muted">
            색상 {availColors.length > 1 && !color && <span className="text-brand-coral">· 색상을 선택해 주세요</span>}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            {colors.map((c) => {
              const out = soldOutColors.includes(c);
              return (
                <button key={c} type="button" disabled={out} onClick={() => setColor(c)} className={chip(color === c, out)}>
                  {c}{out ? " (품절)" : ""}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-3 flex items-center gap-3 text-sm">
        <span className="text-brand-muted">수량</span>
        <input type="number" min={1} value={qty}
          onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
          className="w-20 rounded-xl border border-brand-cream px-3 py-2" />
        <span className="ml-auto font-extrabold">{(unit * qty).toLocaleString("ko-KR")}원</span>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={add}
          className="rounded-full border border-brand-coral px-5 py-2.5 text-sm font-bold text-brand-coral hover:bg-brand-coral/10">
          장바구니 담기
        </button>
        <button type="button" onClick={() => { if (add()) router.push("/cart"); }}
          className="rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">
          바로 주문하기
        </button>
      </div>
      {msg && <p className="mt-3 text-xs font-semibold text-brand-coral">{msg}</p>}
    </div>
  );
}
