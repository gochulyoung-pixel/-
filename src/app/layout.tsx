import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import ChatButton from "@/components/chat-button";
import AuthModalHost from "@/components/auth-modal-host";

export const instant = false;

export const metadata: Metadata = {
  title: "꼬마깜뽀 — 아동복 도매 플랫폼",
  description:
    "매일 새로운 아동복 신상부터 인기 브랜드까지, 사업자 전용 도매 가격으로 만나는 꼬마깜뽀 B2B 쇼핑몰입니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
        <ChatButton />
        <AuthModalHost />
      </body>
    </html>
  );
}
