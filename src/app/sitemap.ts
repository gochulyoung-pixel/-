import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { db, pool } from "@/lib/db";

const BASE = "https://www.ggomacambo.com";

// 대표 화면 + 모든 상품 + 브랜드별 화면. 요청할 때마다 최신 상품으로 만든다.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const pages: MetadataRoute.Sitemap = ["", "/products", "/brands", "/season", "/guide"].map((p) => ({
    url: BASE + p,
    changeFrequency: "daily" as const,
    priority: p === "" ? 1 : 0.8,
  }));
  try {
    await db();
    const prods = (await pool.query("SELECT code, created_at FROM products WHERE visible ORDER BY id DESC LIMIT 5000")).rows as { code: string; created_at: Date }[];
    const brands = (await pool.query("SELECT DISTINCT brand FROM products WHERE visible AND brand <> ''")).rows as { brand: string }[];
    for (const b of brands) pages.push({ url: `${BASE}/products?b=${encodeURIComponent(b.brand)}`, changeFrequency: "daily", priority: 0.7 });
    for (const p of prods) pages.push({ url: `${BASE}/products/${encodeURIComponent(p.code)}`, lastModified: p.created_at, changeFrequency: "weekly", priority: 0.6 });
  } catch (e) {
    console.error("sitemap db error", e); // DB 가 잠깐 안 돼도 기본 화면 목록은 내보낸다
  }
  return pages;
}
