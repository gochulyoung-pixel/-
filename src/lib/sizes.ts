/**
 * 사이즈 글자 읽기: "S/M/L/XL/JS(+2000)/JM(+2000)" 또는 "13/15/17(+2000)" 또는 "FREE"
 * 반환: [["S",0],["M",0],["JS",2000]]  (읽을 수 없으면 null)
 */
export function parseSizeCell(raw: string): [string, number][] | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.toUpperCase() === "FREE") return [["FREE", 0]];
  const parts = s.split("/").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const result: [string, number][] = [];
  for (const part of parts) {
    // 끝에 붙은 (+숫자)만 추가금으로 보고, 그 외 괄호(예: FREE(맘사이즈))는 이름의 일부로 둔다
    const m = part.match(/^(.*?)(?:\(\s*\+?\s*(-?\d[\d,]*)\s*\))?$/);
    if (!m) return null;
    const sizeName = m[1].trim();
    if (!sizeName) return null;
    const extra = m[2] ? Number(m[2].replace(/,/g, "")) : 0;
    result.push([sizeName, Number.isFinite(extra) ? extra : 0]);
  }
  return result.length ? result : null;
}

// [["S",0],["JS",2000]] -> "S/JS(+2000)"
export function formatSizes(sizes: [string, number][]): string {
  return (sizes ?? []).map(([s, e]) => (e ? `${s}(+${e})` : s)).join("/");
}
