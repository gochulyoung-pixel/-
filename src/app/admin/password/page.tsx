"use client";

import { useState } from "react";

export default function AdminPasswordPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setOk(false);
    if (next !== again) {
      setMsg("새 비밀번호 두 칸이 서로 다릅니다.");
      return;
    }
    setBusy(true);
    const r = await fetch("/api/admin/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current, next }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      setOk(true);
      setMsg("비밀번호를 바꿨습니다.");
      setCurrent("");
      setNext("");
      setAgain("");
    } else {
      setMsg(j.error ?? "바꾸지 못했습니다.");
    }
  }

  const input = "mt-1 w-full rounded-xl border border-brand-cream px-3 py-2 text-sm";
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">관리자 비밀번호 변경</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-bold text-brand-charcoal">
          현재 비밀번호
          <input type="password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
        </label>
        <label className="block text-sm font-bold text-brand-charcoal">
          새 비밀번호 (8자 이상)
          <input type="password" className={input} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required minLength={8} />
        </label>
        <label className="block text-sm font-bold text-brand-charcoal">
          새 비밀번호 한 번 더
          <input type="password" className={input} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required minLength={8} />
        </label>
        {msg && (
          <p className={`text-sm font-semibold ${ok ? "text-green-700" : "text-brand-coral"}`}>{msg}</p>
        )}
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-brand-coral px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
          {busy ? "바꾸는 중..." : "비밀번호 바꾸기"}
        </button>
      </form>
    </main>
  );
}
