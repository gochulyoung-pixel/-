// 같은 사람이 너무 많이 시도하는 것을 막는다 (서버 메모리 기준, 서버를 다시 켜면 초기화)
const hits = new Map<string, number[]>();

export function tooMany(key: string, limit = 8, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return list.length > limit;
}

export function clientKey(req: Request, name: string): string {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  return `${name}:${ip}`;
}

export const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "");
export const squash = (s: unknown) => String(s ?? "").replace(/\s+/g, "").toLowerCase();
