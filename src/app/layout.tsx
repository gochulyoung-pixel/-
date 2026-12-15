import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import ChatButton from "@/components/chat-button";
import AuthModalHost from "@/components/auth-modal-host";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  metadataBase: new URL("https://www.ggomacambo.com"),
  title: "꼬마깜뽀 — 아동복 도매 플랫폼",
  description:
    "매일 새로운 아동복 신상부터 인기 브랜드까지, 사업자 전용 도매 가격으로 만나는 꼬마깜뽀 B2B 쇼핑몰입니다.",
  keywords: ["꼬마깜뽀", "아동복 도매", "아동복 도매 플랫폼", "키즈 의류 도매"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "꼬마깜뽀",
    title: "꼬마깜뽀 — 아동복 도매 플랫폼",
    description: "아동복 사장님을 위한 쉽고 편리한 도매 플랫폼",
    url: "https://www.ggomacambo.com",
    locale: "ko_KR",
  },
  other: process.env.NAVER_SITE_VERIFICATION
    ? { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION }
    : undefined,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "꼬마깜뽀", alternateName: "꼬마깜뽀 아동복 도매", url: "https://www.ggomacambo.com" },
    { "@type": "Organization", name: "꼬마깜뽀", url: "https://www.ggomacambo.com", telephone: "010-8282-5465" },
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
