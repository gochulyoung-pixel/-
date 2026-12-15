// 장바구니는 손님 브라우저(localStorage)에 저장된다. 담은 수량을 세고, 바뀔 때 알린다.
export const CART_KEY = "kk_cart";
export const CART_EVENT = "kk-cart-changed";

// 저장된 글자에서 담은 총 수량(개)을 센다. 이상한 값이 있어도 0으로 처리한다.
export function cartCountFrom(raw: string | null): number {
  try {
    const list = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return 0;
    return list.reduce((sum: number, line: { qty?: unknown }) => {
      const q = Number(line?.qty);
      return sum + (Number.isFinite(q) && q > 0 ? Math.floor(q) : 0);
    }, 0);
  } catch {
    return 0;
  }
}

export function cartCount(): number {
  try {
    return cartCountFrom(localStorage.getItem(CART_KEY));
  } catch {
    return 0;
  }
}

// 장바구니가 바뀌었다고 화면의 수량 표시에 알린다
export function notifyCart() {
  window.dispatchEvent(new Event(CART_EVENT));
}
