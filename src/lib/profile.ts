// 회원 배송 정보(받는 분 · 연락처 · 이메일 · 주소) 검사. 가입과 마이페이지가 같은 규칙을 쓴다.
export type Profile = {
  recvName: string; phone: string; email: string; addrRoad: string; addrDetail: string;
};

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

export function validateProfile(raw: Record<string, unknown>): { error: string } | { value: Profile } {
  const recvName = clean(raw.recvName);
  const phone = clean(raw.phone);
  const email = clean(raw.email);
  const addrRoad = clean(raw.addrRoad);
  const addrDetail = clean(raw.addrDetail);

  if (!recvName) return { error: "받는 분(이름 또는 상호명)을 입력하세요." };
  if (recvName.length > 40) return { error: "받는 분 이름이 너무 깁니다." };

  const d = phone.replace(/\D/g, "");
  if (d.length < 9 || d.length > 11) return { error: "연락처를 정확히 입력하세요. 예) 010-0000-0000" };

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 100) {
    return { error: "메일 주소를 정확히 입력하세요. 예) abc@naver.com" };
  }

  // 도로명 주소: 한글이 있고 "…로 12", "…길 3-4" 처럼 도로명과 건물번호가 있어야 한다
  if (addrRoad.length < 8 || addrRoad.length > 150 || !/[가-힣]/.test(addrRoad) || !/(로|길)\s?\d+(-\d+)?/.test(addrRoad)) {
    return { error: "도로명 주소를 건물번호까지 입력하세요. 예) 서울특별시 중구 을지로 100" };
  }
  // 상세 주소: 동·호수·층 같은 숫자가 있어야 한다
  if (addrDetail.length < 2 || addrDetail.length > 60 || !/\d/.test(addrDetail)) {
    return { error: "상세 주소를 동·호수까지 입력하세요. 예) 101동 1203호 (건물이면 3층 305호)" };
  }
  return { value: { recvName, phone, email, addrRoad, addrDetail } };
}

export const fullAddress = (road: string, detail: string) => `${road} ${detail}`.trim();
