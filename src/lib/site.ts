export const navLinks = [
  { href: "/products?sort=new", label: "신상품" },
  { href: "/products", label: "카테고리" },
  { href: "/brands", label: "브랜드" },
  { href: "/products?sort=best", label: "베스트" },
  { href: "/season", label: "시즌기획전" },
  { href: "/guide", label: "필독사항" },
  { href: "/notice", label: "공지사항" },
];

export const categories = [
  { name: "아우터", items: "점퍼 · 가디건 · 패딩 · 집업" },
  { name: "상의", items: "티 · 후드 · 맨투맨 · 니트" },
  { name: "하의", items: "팬츠 · 바지 · 조거 · 스커트" },
  { name: "원피스", items: "원피스 · 드레스" },
  { name: "세트", items: "상하세트 · 셋업" },
  { name: "실내복", items: "내의 · 잠옷" },
  { name: "액세서리", items: "모자 · 양말 · 가방 · 잡화" },
  { name: "슈즈", items: "운동화 · 샌들 · 부츠" },
  { name: "기타", items: "그 외 상품" },
];

// 이 일수 안에 등록된 상품에 "신상" 표시
export const NEW_DAYS = 7;

export const seasons = ["봄 신상", "여름 신상", "가을 신상", "겨울 신상", "바캉스룩", "등원룩"];

export const benefits = [
  "매일 새로운 아동복 신상품",
  "간편한 온라인 주문",
  "상품 이미지 일괄 다운로드",
  "브랜드별 상품 관리",
  "사업자 전용 도매 가격",
  "빠른 고객 상담",
];

export const orderSteps = [
  "회원가입 (사업자 정보 입력)",
  "사업자 정보 확인 후 승인",
  "상품 검색 및 장바구니 담기",
  "주문 확인 및 배송",
];

export function formatWon(n: number | null) {
  if (n === null) return "승인 회원 전용";
  return n.toLocaleString("ko-KR") + "원";
}
