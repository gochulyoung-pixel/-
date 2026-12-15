// 배송 방법과 배송비 규칙. 손님 화면(미리 보기)과 서버(실제 청구)가 같은 규칙을 쓴다.
export const DELIVERY_METHODS = ["사입삼촌픽업", "직접픽업", "택배발송"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const BASE_FEE = 4000;   // 택배발송 기본 배송비
export const JEJU_EXTRA = 3000; // 제주도 주소 추가금 (합계 7,000원)

// 주소가 제주도인지 본다: "제주특별자치도 …", "제주 …", "제주시", "서귀포시" 등
export function isJeju(addr: string): boolean {
  const a = String(addr ?? "").replace(/\s+/g, "");
  return /^(제주|서귀포)|제주특별자치도|제주도|제주시|서귀포시/.test(a);
}

export function shippingFee(method: string, addr: string): number {
  if (method !== "택배발송") return 0;
  return BASE_FEE + (isJeju(addr) ? JEJU_EXTRA : 0);
}

export function isDeliveryMethod(v: unknown): v is DeliveryMethod {
  return (DELIVERY_METHODS as readonly string[]).includes(String(v));
}
