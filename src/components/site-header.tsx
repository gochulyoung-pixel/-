import Link from "next/link";
import { navLinks } from "@/lib/site";
import { getSession } from "@/lib/auth";
import AuthButton from "./auth-button";
import CartLink from "./cart-link";

export default async function SiteHeader() {
  const session = await getSession();
  return (
    <header className="sticky top-0 z-40 border-b border-brand-cream bg-brand-ivory/95 backdrop-blur">
      {!session && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-brand-cream/60 px-4 py-2 text-xs text-brand-charcoal">
          <span>
            사진은 누구나 보실 수 있습니다. <b>도매가는 승인된 소매 거래처만</b> 보입니다.
          </span>
          <AuthButton tab="signup" className="rounded-full bg-brand-charcoal px-3 py-1 font-bold text-white">가입 신청</AuthButton>
          <AuthButton tab="login" className="rounded-full border border-brand-charcoal/30 bg-white px-3 py-1 font-bold">로그인</AuthButton>
        </div>
      )}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        {/* 로고는 일부러 <a> 를 쓴다: 누르면 페이지를 통째로 새로 불러와 맨 위 첫 화면이 나온다 */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-coral text-lg font-bold text-white">
            꼬
          </span>
          <span className="text-lg font-extrabold tracking-tight text-brand-charcoal">꼬마깜뽀</span>
          <span className="hidden text-xs text-brand-muted sm:inline">아동복 도매 플랫폼</span>
        </a>

        <nav className="order-3 flex w-full flex-wrap gap-4 text-sm font-semibold text-brand-charcoal md:order-none md:w-auto">
          {navLinks.map((l) => (
            <Link key={l.label} href={l.href} className="hover:text-brand-coral">{l.label}</Link>
          ))}
        </nav>

        <form action="/products" className="ml-auto hidden md:block">
          <input
            name="q"
            placeholder="상품명 · 상품코드 · 브랜드 검색"
            className="w-64 rounded-full border border-brand-cream bg-white px-4 py-2 text-sm outline-none focus:border-brand-coral"
          />
        </form>

        <div className="flex items-center gap-3 text-sm font-semibold text-brand-charcoal">
          {session ? (
            <>
              {session.role === "admin" ? (
                <Link href="/admin" className="rounded-full bg-brand-charcoal px-3 py-1.5 text-white">관리자</Link>
              ) : (
                <Link href="/mypage" className="hover:text-brand-coral">마이페이지</Link>
              )}
              <a href="/api/logout" className="hover:text-brand-coral">로그아웃</a>
            </>
          ) : (
            <>
              <AuthButton tab="login" className="hover:text-brand-coral">로그인</AuthButton>
              <AuthButton tab="signup" className="rounded-full bg-brand-coral px-3 py-1.5 text-white hover:bg-brand-coral/90">도매 회원가입</AuthButton>
            </>
          )}
          <CartLink key={session ? String(session.id) : "guest"} />
        </div>
      </div>
    </header>
  );
}
