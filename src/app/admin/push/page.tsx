"use client";

import { useEffect, useState } from "react";

export default function AdminPushPage() {
  const [subs, setSubs] = useState<number | null>(null);
  const [title, setTitle] = useState("꼬마깜뽀 신상이 올라왔어요!");
  const [body, setBody] = useState("새 상품이 등록됐어요. 지금 확인해 보세요.");
  const [url, setUrl] = useState("/products?sort=new");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => fetch("/api/admin/push").then((r) => r.json()).then((d) => setSubs(d.subscribers ?? null)).catch(() => {});
  useEffect(() => { load(); }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm(`알림을 신청한 ${subs ?? 0}명에게 지금 보낼까요?`)) return;
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/admin/push", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, body, url }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setMsg(`보냈습니다: 성공 ${d.sent}명 · 실패 ${d.failed}명 · 정리된 신청 ${d.removed}개`); load(); }
    else setErr(d.error ?? "보내지 못했습니다.");
  }

  const input = "mt-1 w-full rounded-xl border border-brand-cream px-3 py-2 text-sm outline-none focus:border-brand-coral";
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">신상 알림 보내기</h1>
      <p className="mt-1 text-sm text-brand-muted">
        알림을 신청한 사람: <b className="text-brand-charcoal">{subs ?? "-"}명</b>. 새 상품을 등록하면 자동으로도 나갑니다.
      </p>
      <form onSubmit={send} className="mt-6 space-y-4 rounded-2xl border border-brand-cream bg-white p-5 text-sm">
        <label className="block font-bold">제목 (60자까지)<input className={input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required /></label>
        <label className="block font-bold">내용 (140자까지)<textarea className={input} rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={140} required /></label>
        <label className="block font-bold">눌렀을 때 열 화면<input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/products?sort=new" /></label>
        {msg && <p className="font-semibold text-green-700">{msg}</p>}
        {err && <p className="font-semibold text-brand-coral">{err}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-brand-coral px-4 py-3 font-bold text-white disabled:opacity-50">
          {busy ? "보내는 중..." : "지금 알림 보내기"}
        </button>
      </form>
    </main>
  );
}
