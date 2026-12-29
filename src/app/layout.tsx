import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import ChatButton from "@/components/chat-button";
import AuthModalHost from "@/components/auth-modal-host";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const instant = false;

const SITE_DESC =
  "꼬마깜뽀는 아동복 도매·애기옷 도매·유아복 도매 플랫폼입니다. 매일 올라오는 아동복 신상과 인기 브랜드를 사업자 전용 도매가로 주문하세요. 남아·여아·베이비 의류, 한복, 아우터, 상의, 하의, 원피스까지.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.ggomacambo.com"),
  title: {
    default: "꼬마깜뽀 | 아동복 도매 · 애기옷 도매 · 유아복 도매 플랫폼",
    template: "%s | 꼬마깜뽀 아동복 도매",
  },
  description: SITE_DESC,
  keywords: [
    "꼬마깜뽀", "아동복 도매", "아동복 도매 플랫폼", "아동복 도매몰", "아동복 도매 사이트",
    "애기옷 도매", "아기옷 도매", "유아복 도매", "베이비 의류 도매", "키즈 의류 도매",
    "아동복 사입", "아동복 신상", "아동복 중도매", "남아 여아 의류 도매", "동대문 아동복 도매",
  ],
  openGraph: {
    type: "website",
    siteName: "꼬마깜뽀",
    title: "꼬마깜뽀 | 아동복 도매 · 애기옷 도매 플랫폼",
    description: SITE_DESC,
    url: "https://www.ggomacambo.com",
    locale: "ko_KR",
    images: [{ url: "/push-icon.png", width: 256, height: 256, alt: "꼬마깜뽀 아동복 도매" }],
  },
  other: process.env.NAVER_SITE_VERIFICATION
    ? { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION }
    : undefined,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite", name: "꼬마깜뽀", alternateName: ["꼬마깜뽀 아동복 도매", "ggomacambo"],
      url: "https://www.ggomacambo.com", inLanguage: "ko-KR",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://www.ggomacambo.com/products?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Organization", name: "꼬마깜뽀", url: "https://www.ggomacambo.com",
      logo: "https://www.ggomacambo.com/push-icon.png", telephone: "010-8282-5465",
      description: "아동복 도매 · 애기옷 도매 · 유아복 도매 플랫폼",
      address: { "@type": "PostalAddress", addressCountry: "KR", addressLocality: "서울특별시 중구", streetAddress: "퇴계로 61, 3층 키즈빌리지 312호" },
    },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await db();
  const session = await getSession();
  // 장바구니를 계정마다 따로 쓰기 위해 지금 계정 번호를 적어 둔다 (로그인 안 하면 guest)
  const owner = session ? String(session.id) : "guest";
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col" data-cart-owner={owner}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <SiteHeader />
        {/* 계정이 바뀌면 화면을 새로 그려서, 장바구니도 새 계정 것으로 다시 읽는다 */}
        <div key={owner} className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
        <ChatButton />
        <AuthModalHost />
      </body>
    </html>
  );
}
