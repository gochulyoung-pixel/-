"use client";

import { useCallback, useEffect, useState } from "react";

type N = { id: number; title: string; body: string; created_at: string };

export default function AdminNoticesPage() {
  const [rows, setRows] = useState<N[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/notices");
    if (res.ok) setRows(await res.json());
    else setErr((await res.json()).error ?? "불러오기 실패");
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add() {
    if (!title.trim()) return;
    await fetch("/api/admin/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    setTitle(""); setBody("");
    load();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">공지사항 관리</h1>
      {err && <p className="mt-2 text-sm font-semibold text-brand-coral">{err}</p>}
      <div className="mt-6 space-y-3 rounded-2xl border border-brand-cream bg-white p-6">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목"
          className="w-full rounded-xl border border-brand-cream px-4 py-2.5 text-sm" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="내용"
          className="w-full rounded-xl border border-brand-cream px-4 py-2.5 text-sm" />
        <button type="button" onClick={add} className="rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white">등록</button>
      </div>
      <ul className="mt-6 space-y-2">
        {rows.map((n) => (
          <li key={n.id} className="rounded-2xl border border-brand-cream bg-white px-5 py-3 text-sm">
            <span className="font-bold">{n.title}</span>
            <span className="ml-2 text-xs text-brand-muted">{String(n.created_at).slice(0, 10)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
