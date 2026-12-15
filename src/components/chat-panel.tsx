"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Msg = { who: string; body: string; created_at: string };

const topics = [
  "도매 회원가입 문의",
  "상품 및 가격 문의",
  "재고 및 품절 문의",
  "주문 및 배송 문의",
  "교환 및 반품 문의",
  "기타 문의",
];

export default function ChatPanel({ product }: { product: string }) {
  const [thread, setThread] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState(product ? `[${product}] 문의드립니다.` : "");
  const [sentProduct, setSentProduct] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let key = localStorage.getItem("kk_thread");
    if (!key) {
      key = "g" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("kk_thread", key);
    }
    setThread(key);
  }, []);

  const load = useCallback(async (key: string) => {
    if (!key) return;
    const res = await fetch(`/api/chat/messages?thread=${encodeURIComponent(key)}`);
    if (res.ok) setMsgs(await res.json());
  }, []);

  useEffect(() => {
    if (!thread) return;
    load(thread);
    const t = setInterval(() => load(thread), 5000);
    return () => clearInterval(t);
  }, [thread, load]);

  useEffect(() => {
    boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight });
  }, [msgs]);

  async function send() {
    if (!text.trim() || !thread) return;
    const body = (!sentProduct && product) ? `[${product}] ${text}` : text;
    await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thread, body }),
    });
    setSentProduct(true);
    setText("");
    load(thread);
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">꼬마깜뽀 상담톡</h1>
      <p className="mt-1 text-sm text-brand-muted">안녕하세요! 꼬마깜뽀입니다. 무엇을 도와드릴까요?</p>

      <div ref={boxRef} className="mt-6 h-72 space-y-3 overflow-y-auto rounded-2xl border border-brand-cream bg-white p-5">
        {msgs.length === 0 && (
          <p className="text-sm text-brand-muted">상담 항목을 고르거나 아래에 문의를 남겨주세요.</p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`max-w-80 rounded-2xl px-4 py-2.5 text-sm ${m.who === "admin" ? "bg-brand-coral/10 text-brand-charcoal" : "ml-auto bg-brand-cream text-brand-charcoal"}`}>
            <p className="mt-0.5 whitespace-pre-wrap">{m.body}</p>
            <p className="mt-1 text-right text-[10px] text-brand-muted">{String(m.created_at).slice(5, 16).replace("T", " ")}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {topics.map((t) => (
          <button key={t} type="button" onClick={() => setText(`${t}: `)}
            className="rounded-xl border border-brand-cream px-3 py-2 text-xs font-semibold text-brand-charcoal hover:border-brand-coral">
            {t}
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3}
          placeholder="문의 내용을 입력하세요."
          className="flex-1 rounded-2xl border border-brand-cream p-3 text-sm outline-none focus:border-brand-coral" />
        <button type="button" onClick={send}
          className="self-end rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">
          보내기
        </button>
      </div>
    </main>
  );
}
