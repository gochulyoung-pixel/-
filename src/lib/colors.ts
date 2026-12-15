// "핑크/민트" 또는 "핑크, 민트" -> ["핑크", "민트"]
export function splitColors(color: string): string[] {
  const out: string[] = [];
  for (const c of String(color ?? "").split(/[\/,]/)) {
    const t = c.trim();
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
