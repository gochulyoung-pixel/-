"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CART_EVENT, cartCount } from "@/lib/cart";

// 위쪽 메뉴의 "장바구니" + 담은 수량
export default function CartLink() {
  const [n, setN] = useState(0);

  useEffect(() => {
    const update = () => setN(cartCount());
    update();
    window.addEventListener(CART_EVENT, update);   // 이 창에서 담거나 바꿨을 때
    window.addEventListener("storage", update);    // 다른 창에서 바꿨을 때
    return () => {
      window.removeEventListener(CART_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return (
    <Link href="/cart" className="inline-flex items-center gap-1 hover:text-brand-coral"
      aria-label={n > 0 ? `장바구니, ${n}개 담김` : "장바구니"}>
      장바구니
      {n > 0 && (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand-coral px-1.5 text-[11px] font-bold leading-5 text-white">
          {n > 999 ? "999+" : n}
        </span>
      )}
    </Link>
  );
}
