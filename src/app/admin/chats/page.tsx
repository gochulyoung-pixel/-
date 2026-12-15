"use client";

import { useCallback, useEffect, useState } from "react";

type Thread = {
  thread: string; last: string; lastAt: string; lastWho: string;
  messages: { who: string; body: string; created_at: string }[];
};

export default function AdminChatsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<string>("");
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/chats");
    if (res.ok) {
      const data: Thread[] = await res.json();
      setThreads(data);
      if (!active && data.length) setActive(data[0].thread);
    } else {
      setErr((await res.json()).error ?? "불러오기 실패");
    }
  }, [active]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const current = threads.find((t) => t.thread === active);

  async function send() {
    if (!reply.trim() || !active) return;
    await fetch("/api/admin/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thread: active, body: reply }),
    });
    setReply("");
    load();
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">실시간 상담 관리</h1>
      <p className="mt-1 text-sm text-brand-muted">마지막 보낸 사람이 고객인 문의가 미답변 상태입니다.</p>
      {err && <p className="mt-2 text-sm font-semibold text-brand-coral">{err}</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <ul className="space-y-2 md:col-span-1">
          {threads.map((t) => (
            <li key={t.thread}>
              <button type="button" onClick={() => setActive(t.thread)}
                className={`w-full rounded-2xl border px-4 py-3 text-left text-sm ${active === t.thread ? "border-brand-coral bg-white" : "border-brand-cream bg-white"}`}>
                <p className="font-bold">{t.thread.startsWith("m") ? "회원 문의" : "일반 문의"} · {t.thread}</p>
                <p className="mt-1 truncate text-xs text-brand-muted">{t.last}</p>
                <p className="mt-1 text-[10px] text-brand-muted">
                  {String(t.lastAt).slice(5, 16).replace("T", " ")} · {t.lastWho === "user" ? "미답변" : "답변 완료"}
                </p>
              </button>
            </li>
          ))}
          {threads.length === 0 && <li className="text-sm text-brand-muted">상담이 없습니다.</li>}
        </ul>

        <div className="md:col-span-2">
          <div className="h-80 space-y-3 overflow-y-auto rounded-2xl border border-brand-cream bg-white p-5">
            {(current?.messages ?? []).map((m, i) => (
              <div key={i} className={`max-w-72 rounded-2xl px-4 py-2.5 text-sm ${m.who === "admin" ? "ml-auto bg-brand-coral/10" : "bg-brand-cream"}`}>
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className="mt-1 text-right text-[10px] text-brand-muted">{String(m.created_at).slice(5, 16).replace("T", " ")}</p>
              </div>
            ))}
            {!current && <p className="text-sm text-brand-muted">좌측에서 상담을 선택하세요.</p>}
          </div>
          <div className="mt-3 flex gap-2">
            <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="답변을 입력하세요"
              onKeyDown={(e) => { if (e.key === "Enter") send(); }}
              className="flex-1 rounded-full border border-brand-cream px-5 py-2.5 text-sm" />
            <button type="button" onClick={send} className="rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white">보내기</button>
          </div>
        </div>
      </div>
    </main>
  );
}
