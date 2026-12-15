// 브랜드 이름의 첫 글자로 A-Z, ㄱㄴㄷ 묶음을 정한다.
const CHO = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
const MERGE: Record<string, string> = { "ㄲ": "ㄱ", "ㄸ": "ㄷ", "ㅃ": "ㅂ", "ㅆ": "ㅅ", "ㅉ": "ㅈ" };

export const KO_INDEX = ["ㄱ","ㄴ","ㄷ","ㄹ","ㅁ","ㅂ","ㅅ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];

export function brandIndex(name: string): string {
  const s = String(name ?? "").replace(/^[^0-9A-Za-z가-힣]+/, "");
  const ch = s.charAt(0);
  if (!ch) return "#";
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const cho = CHO[Math.floor((code - 0xac00) / 588)];
    return MERGE[cho] ?? cho;
  }
  if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
  return "#";
}

// 영문(A-Z) 먼저, 그 다음 한글(가나다), 마지막에 숫자·기호
export function compareBrands(a: string, b: string): number {
  const rank = (n: string) => {
    const i = brandIndex(n);
    return /^[A-Z]$/.test(i) ? 0 : i === "#" ? 2 : 1;
  };
  const ra = rank(a), rb = rank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b, "ko");
}

// 붙여 넣은 글자에서 브랜드 이름만 뽑는다 (줄바꿈·쉼표·탭으로 구분, "(37)" 같은 개수는 지움)
export function parseBrandNames(text: string): string[] {
  const out = new Set<string>();
  for (const raw of String(text ?? "").split(/[\n\r,\t]+/)) {
    const name = raw.replace(/\(\s*\d+\s*\)\s*$/, "").replace(/\s+/g, " ").trim();
    if (name && name.length <= 40 && name !== "전체") out.add(name);
  }
  return Array.from(out);
}
