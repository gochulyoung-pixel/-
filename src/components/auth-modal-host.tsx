"use client";

import { useEffect, useState } from "react";
import AuthPanel, { type AuthTab } from "./auth-panel";

export const AUTH_EVENT = "kk-auth-open";

// 사이트 어디서든 AuthButton 을 누르면 이 창이 열린다.
export default function AuthModalHost() {
  const [open, setOpen] = useState<AuthTab | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(((e as CustomEvent).detail as AuthTab) ?? "login");
      setRound((n) => n + 1);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    window.addEventListener(AUTH_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(AUTH_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
      <div role="dialog" aria-modal="true" aria-label="로그인 및 가입 신청"
        className="relative my-4 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-brand-charcoal">소매 거래처 가입 신청</h2>
            <p className="mt-1 text-sm text-brand-muted">사업자 정보를 남겨주시면 확인 후 승인해 드립니다.</p>
          </div>
          <button type="button" onClick={() => setOpen(null)} aria-label="닫기"
            className="rounded-lg border border-brand-cream px-2.5 py-1 text-lg leading-none text-brand-muted hover:text-brand-charcoal">
            ×
          </button>
        </div>
        <div className="mt-4">
          <AuthPanel key={round} initialTab={open} onClose={() => setOpen(null)} />
        </div>
      </div>
    </div>
  );
}
