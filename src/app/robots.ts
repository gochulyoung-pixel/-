import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/mypage", "/cart", "/customer", "/login", "/signup", "/notice"],
    },
    sitemap: "https://www.ggomacambo.com/sitemap.xml",
  };
}
