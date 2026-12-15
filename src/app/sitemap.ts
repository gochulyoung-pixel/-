import type { MetadataRoute } from "next";

const BASE = "https://www.ggomacambo.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/products", "/brands", "/season", "/guide"].map((p) => ({
    url: BASE + p,
    changeFrequency: "daily" as const,
    priority: p === "" ? 1 : 0.7,
  }));
}
