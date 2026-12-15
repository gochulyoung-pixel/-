"use client";

import { useCallback, useEffect, useState } from "react";
import GuideBody from "@/components/guide-body";

type G = { id: number; title: string; body: string; sort: number };

const field = "mt-1 w-full rounded-xl border border-brand-cream bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-coral";

export default function AdminGuidesPage() {
  const [rows, setRows] = useState<G[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null); // null = 새 항목
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (selectId?: number | null) => {
    const res = await fetch("/api/admin/guides");
    if (!res.ok) return setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? "불러오지 못했습니다." });
    const data: G[] = await res.json();
    setRows(data);
    const pick = selectId === undefined ? data[0] : data.find((g) => g.id === selectId) ?? data[0];
    if (selectId !== null && pick) { setActiveId(pick.id); setTitle(pick.title); setBody(pick.body); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function open(g: G) { setActiveId(g.id); setTitle(g.title); setBody(g.body); setMsg(null); }
  function startNew() { setActiveId(null); setTitle(""); setBody(""); setMsg(null); }

  async function save() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/guides", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: activeId ?? undefined, title, body }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data.error ?? "저장하지 못했습니다." });
    setMsg({ ok: true, text: "저장했습니다. 필독사항 화면에 바로 반영됩니다." });
    load(data.id);
  }

  async function move(g: G, dir: "up" | "down") {
    await fetch("/api/admin/guides", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: g.id, move: dir }),
    });
    load(activeId ?? undefined);
  }

  async function remove() {
    if (activeId === null) return;
    if (!confirm(`「${title}」 항목을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    const res = await fetch("/api/admin/guides", {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: activeId }),
    });
    if (res.ok) { setMsg({ ok: true, text: "삭제했습니다." }); load(); }
    else setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? "삭제하지 못했습니다." });
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">필독사항 관리</h1>
      <p className="mt-1 text-sm text-brand-muted">
        손님이 보는 <b>필독사항</b> 화면의 항목과 글을 쓰고 고칩니다. 홈 화면의 색깔 단추도 이 항목들입니다.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[16rem_1fr]">
        <aside className="space-y-2">
          {rows.map((g, i) => (
            <div key={g.id} className={`flex items-center gap-1 rounded-xl border px-3 py-2 ${activeId === g.id ? "border-brand-coral bg-white" : "border-brand-cream bg-white"}`}>
              <button type="button" onClick={() => open(g)} className="flex-1 truncate text-left text-sm font-bold">{g.title}</button>
              <button type="button" onClick={() => move(g, "up")} disabled={i === 0} aria-label="위로"
                className="rounded px-1.5 text-xs text-brand-muted disabled:opacity-20">▲</button>
              <button type="button" onClick={() => move(g, "down")} disabled={i === rows.length - 1} aria-label="아래로"
                className="rounded px-1.5 text-xs text-brand-muted disabled:opacity-20">▼</button>
            </div>
          ))}
          <button type="button" onClick={startNew}
            className="w-full rounded-xl border border-dashed border-brand-coral px-3 py-2 text-sm font-bold text-brand-coral">
            + 새 항목 추가
          </button>
        </aside>

        <section>
          <div className="rounded-2xl border border-brand-cream bg-white p-5 text-sm">
            <p className="font-bold">{activeId === null ? "새 항목" : "항목 고치기"}</p>
            <label className="mt-3 block">제목 (색깔 단추에 나오는 이름)
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={30} className={field} />
            </label>
            <label className="mt-3 block">내용
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} className={field + " font-mono leading-6"} />
            </label>
            <div className="mt-3 rounded-xl bg-brand-ivory px-4 py-3 text-xs leading-6 text-brand-charcoal">
              <b>글 쓰는 방법</b><br />
              <code># 글</code> → 굵은 소제목 &nbsp;·&nbsp; <code>!! 글</code> → <b className="text-red-600 underline">빨간 강조 글</b> &nbsp;·&nbsp; 빈 줄 → 문단 나누기<br />
              그 밖의 줄은 보통 글씨로 나옵니다. 줄을 바꾸면 그대로 줄이 바뀝니다.
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={save} disabled={busy || !title.trim()}
                className="rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
                {busy ? "저장 중..." : "저장"}
              </button>
              {activeId !== null && (
                <button type="button" onClick={remove}
                  className="rounded-full border border-red-300 px-5 py-2.5 text-sm font-bold text-red-700">삭제</button>
              )}
              <a href={activeId ? `/guide?s=${activeId}` : "/guide"} target="_blank" rel="noreferrer"
                className="rounded-full border border-brand-cream px-5 py-2.5 text-sm font-bold">손님 화면 보기</a>
            </div>
            {msg && (
              <p className={`mt-3 rounded-xl px-4 py-2 text-xs font-semibold ${msg.ok ? "bg-brand-cream text-brand-charcoal" : "bg-red-50 text-red-700"}`}>
                {msg.text}
              </p>
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-brand-cream bg-white p-5">
            <p className="text-xs font-bold text-brand-muted">미리 보기 (저장하기 전에 모양을 볼 수 있습니다)</p>
            <h2 className="mt-3 text-base font-extrabold text-emerald-700">{title || "제목"}</h2>
            <div className="mt-3"><GuideBody text={body} /></div>
          </div>
        </section>
      </div>
    </main>
  );
}
