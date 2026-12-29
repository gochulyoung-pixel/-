"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cartCount, readCart, writeCart } from "@/lib/cart";
import { optSold } from "@/lib/soldout";

type Size = [string, number];

export default function AddToCart({
  code, name, basePrice, sizes, colors, soldOutSizes, soldOutColors, soldOutOptions, approved, soldOut,
}: {
  code: string; name: string; basePrice: number; sizes: Size[];
  colors: string[]; soldOutSizes: string[]; soldOutColors: string[]; soldOutOptions: string[];
  approved: boolean; soldOut: boolean;
}) {
  const router = useRouter();
  const info = { sold_out_sizes: soldOutSizes, sold_out_colors: soldOutColors, sold_out_options: soldOutOptions };
  const colorList = colors.length ? colors : [""];
  // 이 색상 + 사이즈 조합이 품절인가
  const sold = (c: string, s: string) => optSold(info, c, s);
  const sizeOutAll = (s: string) => colorList.every((c) => sold(c, s)); // 모든 색상에서 품절인 사이즈
  const colorOutAll = (c: string) => sizes.every(([s]) => sold(c, s)); // 모든 사이즈가 품절인 색상
  const firstSize = sizes.find(([s]) => !sizeOutAll(s))?.[0] ?? "";
  const availColors = colors.filter((c) => !colorOutAll(c));
  // 색상이 하나뿐이면 미리 골라 두고, 여러 개면 손님이 직접 고른다 (다른 색이 실수로 주문되는 것을 막는다)
  const [color, setColor] = useState<string>(availColors.length === 1 ? availColors[0] : "");
  const [size, setSize] = useState<string>(
    sizes.find(([s]) => !sold(availColors.length === 1 ? availColors[0] : "", s) && !sizeOutAll(s))?.[0] ?? firstSize
  );
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");

  function pickColor(c: string) {
    setColor(c);
    // 지금 사이즈가 이 색상에서 품절이면 살 수 있는 첫 사이즈로 바꾼다
    if (sold(c, size)) setSize(sizes.find(([s]) => !sold(c, s))?.[0] ?? "");
  }

  const unit = basePrice + (sizes.find((s) => s[0] === size)?.[1] ?? 0);
  const noSize = !firstSize;
  const noColor = colors.length > 0 && availColors.length === 0;

  function add(): boolean {
    if (colors.length > 0 && !color) {
      setMsg("색상을 선택해 주세요.");
      return false;
    }
    if (!size || sold(color, size)) {
      setMsg("이 옵션은 품절입니다. 다른 옵션을 선택해 주세요.");
      return false;
    }
    try {
      writeCart([...readCart(), { code, name, size, color, qty, unitPrice: unit }]);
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
          // 색상을 골랐으면 그 색상 기준, 아직이면 모든 색상이 품절일 때만 품절로 보여 준다
          const out = color ? sold(color, s) : sizeOutAll(s);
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
              const out = colorOutAll(c);
              return (
                <button key={c} type="button" disabled={out} onClick={() => pickColor(c)} className={chip(color === c, out)}>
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
