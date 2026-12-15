export const SEASONS = ["봄", "여름", "가을", "겨울"];

// 글자 안에서 계절 낱말을 찾는다. 여러 개면 먼저 나온 것을 쓴다. 예) "꼬마깜뽀_2027겨울신상.zip" -> 겨울
export function detectSeason(text: string): string {
  const s = String(text ?? "");
  let best = "";
  let bestAt = Infinity;
  for (const season of SEASONS) {
    const at = s.indexOf(season);
    if (at >= 0 && at < bestAt) { best = season; bestAt = at; }
  }
  return best;
}

// 상품명 앞에 [겨울] 을 붙인다. 이미 붙어 있으면 그대로 둔다.
export function withSeasonPrefix(name: string, season: string): string {
  const n = String(name ?? "").trim();
  if (!season || n.startsWith(`[${season}]`)) return n;
  return `[${season}]${n}`;
}

export function currentSeason(date = new Date()): string {
  const m = date.getMonth() + 1;
  if (m >= 3 && m <= 5) return "봄";
  if (m >= 6 && m <= 8) return "여름";
  if (m >= 9 && m <= 11) return "가을";
  return "겨울";
}
