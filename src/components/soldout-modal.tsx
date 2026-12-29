"use client";

import { useMemo, useState } from "react";
import { splitColors } from "@/lib/colors";
import { optKey, optSold } from "@/lib/soldout";

type Prod = {
  code: string; name: string; color: string; sizes: [string, number][];
  sold_out_sizes: string[]; sold_out_colors: string[]; sold_out_options: string[];
};

// 옵션별 품절 · 입고 설정: 색상마다 사이즈 칸을 보여 주고, 고른 옵션을 한꺼번에 품절 또는 입고로 바꾼다.
export default function SoldOutModal({
  product, onClose, onSaved,
}: {
  product: Prod; onClose: () => void; onSaved: () => void;
}) {
  const colors = useMemo(() => {
    const c = splitColors(product.color);
    return c.length ? c : [""]; // 색상이 없는 상품은 한 줄만 보여 준다
  }, [product.color]);
  const sizes = product.sizes.map(([s]) => s);

  const [tab, setTab] = useState<"out" | "in">("out");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // 지금 품절인 옵션 전부 (예전 사이즈별 · 색상별 품절도 풀어서 포함)
  const soldNow = useMemo(
    () => colors.flatMap((c) => sizes.filter((s) => optSold(product, c, s)).map((s) => optKey(c, s))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [product, colors]
  );
  const isSold = (c: string, s: string) => soldNow.includes(optKey(c, s));
  // 이 탭에서 고를 수 있는 옵션: 품절처리 탭은 판매 중인 옵션, 입고처리 탭은 품절인 옵션
  const selectable = (c: string, s: string) => (tab === "out" ? !isSold(c, s) : isSold(c, s));
  const allKeys = colors.flatMap((c) => sizes.filter((s) => selectable(c, s)).map((s) => optKey(c, s)));

  function changeTab(t: "out" | "in") { setTab(t); setPicked([]); setErr(""); }
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const rowKeys = (c: string) => sizes.filter((s) => selectable(c, s)).map((s) => optKey(c, s));

  async function apply() {
    if (!picked.length) return;
    setBusy(true); setErr("");
    const next = tab === "out"
      ? Array.from(new Set([...soldNow, ...picked]))
      : soldNow.filter((k) => !picked.includes(k));
    const res = await fetch("/api/admin/products", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: product.code, soldOutOptions: next }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { setPicked([]); onSaved(); }
    else setErr(data.error ?? "저장에 실패했습니다.");
  }

  const allOn = allKeys.length > 0 && picked.length === allKeys.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-brand-charcoal">옵션별 품절 · 입고 설정</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="text-2xl leading-none text-brand-muted">×</button>
        </div>
        <p className="mt-1 truncate text-xs text-brand-muted">{product.name} ({product.code})</p>

        <div className="mt-4 grid grid-cols-2 border-b border-brand-cream text-sm font-bold">
          {(["out", "in"] as const).map((t) => (
            <button key={t} type="button" onClick={() => changeTab(t)}
              className={`py-2.5 ${tab === t ? "border-b-2 border-brand-charcoal text-brand-charcoal" : "text-brand-muted"}`}>
              {t === "out" ? "품절처리" : "입고처리"}
            </button>
          ))}
        </div>

        <p className="mt-3 text-xs text-brand-muted">
          {tab === "out" ? "품절로 바꿀 옵션을 고르세요. 품절 옵션은 손님이 주문할 수 없습니다." : "다시 판매할 옵션을 고르세요."}
        </p>

        <label className="mt-3 flex cursor-pointer items-center gap-2 border-b border-brand-cream pb-3 text-sm">
          <input type="checkbox" checked={allOn} disabled={allKeys.length === 0}
            onChange={() => setPicked(allOn ? [] : allKeys)} />
          전체선택 ({picked.length}/{allKeys.length})
        </label>

        <div className="mt-2 flex-1 overflow-y-auto">
          {colors.map((c) => {
            const keys = rowKeys(c);
            const rowOn = keys.length > 0 && keys.every((k) => picked.includes(k));
            return (
              <div key={c || "none"} className="py-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={rowOn} disabled={keys.length === 0}
                    onChange={() => setPicked((p) => rowOn ? p.filter((k) => !keys.includes(k)) : Array.from(new Set([...p, ...keys])))} />
                  {c || "옵션"}
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {sizes.map((s) => {
                    const k = optKey(c, s);
                    const can = selectable(c, s);
                    const on = picked.includes(k);
                    return (
                      <button key={s} type="button" disabled={!can} onClick={() => toggle(k)}
                        className={`rounded-lg border px-2 py-3 text-sm font-bold ${
                          on ? "border-brand-coral bg-brand-coral/10 text-brand-coral"
                          : can ? "border-gray-300 text-brand-charcoal"
                          : "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400"}`}>
                        {s}
                        {isSold(c, s) && <span className="ml-1 text-[10px] text-red-600">품절</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-2 border-t border-brand-cream pt-3 text-xs text-brand-muted">
          {picked.length ? `${picked.length}개 옵션을 골랐습니다.` : "옵션을 선택해 주세요"}
        </p>
        {err && <p className="mt-1 text-xs font-semibold text-brand-coral">{err}</p>}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose}
            className="rounded-lg border border-brand-coral py-3 text-sm font-bold text-brand-coral">닫기</button>
          <button type="button" onClick={apply} disabled={busy || picked.length === 0}
            className="rounded-lg bg-brand-coral py-3 text-sm font-bold text-white disabled:bg-gray-300">
            {busy ? "저장 중..." : tab === "out" ? "품절처리" : "입고처리"}
          </button>
        </div>
      </div>
    </div>
  );
}
