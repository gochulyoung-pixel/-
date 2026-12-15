"use client";

import { useCallback, useEffect, useState } from "react";

type B = { name: string; cnt: number };

export default function AdminBrandsPage() {
  const [rows, setRows] = useState<B[]>([]);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/brands");
    if (res.ok) setRows(await res.json());
    else setErr((await res.json()).error ?? "불러오기 실패");
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add() {
    setMsg(""); setErr("");
    const res = await fetch("/api/admin/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names: text }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`입력 ${data.requested}개 중 ${data.added}개를 새로 등록했습니다. (이미 있던 브랜드는 건너뜁니다)`);
      setText("");
      load();
    } else {
      setErr(data.error ?? "등록에 실패했습니다.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">브랜드 관리</h1>
      <p className="mt-1 text-sm text-brand-muted">
        브랜드 이름을 한 줄에 하나씩, 또는 쉼표로 구분해서 붙여 넣으세요. 「이름(37)」처럼 뒤에 개수가 붙어 있어도 개수는 자동으로 지워집니다.
        ZIP 업로드에 나온 브랜드는 자동으로 등록됩니다.
      </p>
      <div className="mt-6 rounded-2xl border border-brand-cream bg-white p-5">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10}
          placeholder={"예)\n릴리부스\n피넛앤버터\nBBB(37)\ndot(도트)"}
          className="w-full rounded-xl border border-brand-cream p-3 text-sm outline-none focus:border-brand-coral" />
        <button type="button" onClick={add} disabled={!text.trim()}
          className="mt-3 rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
          브랜드 일괄 등록
        </button>
        {msg && <p className="mt-3 text-sm font-semibold text-brand-charcoal">{msg}</p>}
        {err && <p className="mt-3 text-sm font-semibold text-brand-coral">{err}</p>}
      </div>

      <h2 className="mt-8 text-lg font-extrabold text-brand-charcoal">등록된 브랜드 {rows.length}개</h2>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {rows.map((b) => (
          <span key={b.name} className="rounded-full border border-brand-cream bg-white px-3 py-1">
            {b.name}{b.cnt > 0 ? <span className="ml-1 text-xs text-brand-muted">({b.cnt})</span> : null}
          </span>
        ))}
      </div>
    </main>
  );
}
