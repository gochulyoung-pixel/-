// 장바구니는 손님 브라우저(localStorage)에 저장된다.
// 계정마다 따로 저장한다: "kk_cart:<회원번호>", 로그인 안 한 사람은 "kk_cart:guest".
// 지금 누가 로그인했는지는 화면 맨 바깥(<body data-cart-owner>)에 서버가 적어 둔다.
export const CART_EVENT = "kk-cart-changed";
const LEGACY_KEY = "kk_cart"; // 예전에 모든 계정이 같이 쓰던 이름

export type CartItem = { code: string; name: string; size: string; color?: string; qty: number; unitPrice: number };

export function cartOwner(): string {
  if (typeof document === "undefined") return "guest";
  return document.body?.dataset.cartOwner || "guest";
}

export function cartKey(): string {
  return `kk_cart:${cartOwner()}`;
}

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

function dropLegacy() {
  try {
    // 예전 공용 장바구니는 누구 것인지 알 수 없어서 지운다
    localStorage.removeItem(LEGACY_KEY);
  } catch {}
}

export function readCart(): CartItem[] {
  dropLegacy();
  try {
    const list = JSON.parse(localStorage.getItem(cartKey()) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]) {
  try {
    localStorage.setItem(cartKey(), JSON.stringify(items));
  } catch {}
  notifyCart();
}

export function clearCart() {
  try {
    localStorage.removeItem(cartKey());
  } catch {}
  notifyCart();
}

export function cartCount(): number {
  dropLegacy();
  try {
    return cartCountFrom(localStorage.getItem(cartKey()));
  } catch {
    return 0;
  }
}

// 장바구니가 바뀌었다고 화면의 수량 표시에 알린다
export function notifyCart() {
  window.dispatchEvent(new Event(CART_EVENT));
}
