"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatSizes, parseSizeCell } from "@/lib/sizes";
import { splitColors } from "@/lib/colors";
import { shrinkImage } from "@/lib/shrink-image";
import { optSold } from "@/lib/soldout";
import SoldOutModal from "@/components/soldout-modal";

type P = {
  code: string; name: string; brand: string; category: string; color: string; season: string;
  base_price: number; sizes: [string, number][]; sold_out: boolean; stock: number; image_count: number;
  sold_out_sizes: string[]; sold_out_colors: string[]; sold_out_options: string[];
};

type Edit = {
  code: string; name: string; color: string; sizes: string; price: string; stock: string;
};

const emptyNew = { code: "", brand: "", name: "", color: "", category: "", season: "", basePrice: "", sizes: "", stock: "100" };

export default function AdminProductsPage() {
  const [rows, setRows] = useState<P[]>([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [nf, setNf] = useState(emptyNew);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [optModal, setOptModal] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/products");
    if (res.ok) { setRows(await res.json()); setErr(""); }
    else setErr((await res.json()).error ?? "불러오기 실패");
  }, []);

  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return rows;
    return rows.filter((p) => `${p.code} ${p.name} ${p.brand} ${p.color} ${p.category}`.toLowerCase().includes(k));
  }, [rows, q]);

  function openEdit(p: P) {
    setEdit({
      code: p.code, name: p.name, color: p.color, sizes: formatSizes(p.sizes),
      price: String(p.base_price), stock: String(p.stock),
    });
    setMsg(""); setErr("");
  }

  async function post(body: object) {
    const res = await fetch("/api/admin/products", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, error: data.error as string | undefined };
  }

  async function save() {
    if (!edit) return;
    setBusy(true); setErr(""); setMsg("");
    const r = await post({
      code: edit.code, color: edit.color, sizesText: edit.sizes, basePrice: edit.price, stock: edit.stock,
    });
    setBusy(false);
    if (r.ok) { setMsg(`${edit.code} 을(를) 수정했습니다.`); setEdit(null); load(); }
    else setErr(r.error ?? "수정에 실패했습니다.");
  }

  async function toggleSoldOut(p: P) {
    await post({ code: p.code, soldOut: !p.sold_out });
    load();
  }

  // 선택한 상품 한꺼번에 품절 / 재입고 / 삭제
  async function bulk(action: "soldout" | "restock" | "delete", codes: string[]) {
    if (!codes.length) return;
    const label = { soldout: "품절 처리", restock: "재입고 처리", delete: "삭제" }[action];
    const warn = action === "delete" ? `\n사진도 함께 지워지고 되돌릴 수 없습니다.\n(이미 들어온 주문 기록은 그대로 남습니다)` : "";
    if (!confirm(`선택한 ${codes.length}개 상품을 ${label}할까요?${warn}`)) return;
    setBusy(true); setErr(""); setMsg("");
    const res = await fetch("/api/admin/products/bulk", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, codes }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setMsg(`${data.count}개 상품을 ${label}했습니다.${data.photoFails ? ` (사진 ${data.photoFails}곳은 지우지 못했습니다.)` : ""}`);
      setPicked([]);
      load();
    } else {
      setErr(data.error ?? `${label}에 실패했습니다.`);
    }
  }

  async function remove(p: P) {
    if (!confirm(`「${p.name}」(${p.code}) 상품을 삭제할까요?\n사진도 함께 지워지고 되돌릴 수 없습니다.\n(이미 들어온 주문 기록은 그대로 남습니다)`)) return;
    const res = await fetch("/api/admin/products", {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: p.code }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { setMsg(`${p.code} 을(를) 삭제했습니다.`); setErr(""); load(); }
    else setErr(data.error ?? "삭제에 실패했습니다.");
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");
    const fd = new FormData();
    for (const [k, v] of Object.entries(nf)) fd.append(k, v);
    let total = 0;
    for (const f of files) {
      const small = await shrinkImage(f, 1600, 800 * 1024);
      total += small.size;
      fd.append("images", small);
    }
    // 인터넷 서버(Vercel)는 한 번에 약 4.5MB 까지만 받는다
    if (total > 4 * 1024 * 1024) {
      setBusy(false);
      return setErr("사진 용량이 너무 큽니다. 사진 수를 줄여 먼저 등록하고, 나머지는 ZIP 업로드로 올려 주세요.");
    }
    const res = await fetch("/api/admin/products/new", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({ error: `서버 오류 (${res.status})` }));
    setBusy(false);
    if (res.ok) {
      setMsg(`등록했습니다: ${data.name} (코드 ${data.code}, 사진 ${data.images}장)`);
      setNf(emptyNew); setFiles([]); setShowNew(false); load();
    } else {
      setErr(data.error ?? "등록에 실패했습니다.");
    }
  }

  const input = "mt-1 w-full rounded-xl border border-brand-cream px-3 py-2 text-sm outline-none focus:border-brand-coral";
  const nfSet = (k: keyof typeof emptyNew) => (e: React.ChangeEvent<HTMLInputElement>) => setNf({ ...nf, [k]: e.target.value });

  return (
    <main className={`mx-auto w-full max-w-6xl px-4 py-10 ${picked.length > 0 ? "pb-28" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-brand-charcoal">상품 관리</h1>
        <button type="button" onClick={() => { setShowNew(!showNew); setMsg(""); setErr(""); }}
          className="rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white">
          {showNew ? "개별 등록 닫기" : "+ 상품 개별 등록"}
        </button>
      </div>
      <p className="mt-1 text-sm text-brand-muted">
        색상 · 사이즈 · 도매가 · 수량을 고치고 삭제할 수 있습니다. 가격을 바꾸면 변경 이력이 저장됩니다. 대량 등록은 통합 업로드를 쓰세요.
      </p>
      {err && <p className="mt-3 rounded-xl bg-brand-coral/10 px-4 py-2 text-sm font-semibold text-brand-coral">{err}</p>}
      {msg && <p className="mt-3 rounded-xl bg-brand-cream px-4 py-2 text-sm font-semibold text-brand-charcoal">{msg}</p>}

      {showNew && (
        <form onSubmit={create} className="mt-5 rounded-2xl border border-brand-coral bg-white p-5 text-sm">
          <p className="font-bold">상품 개별 등록</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <label>브랜드 *<input value={nf.brand} onChange={nfSet("brand")} className={input} /></label>
            <label className="md:col-span-2">상품명 *<input value={nf.name} onChange={nfSet("name")} className={input} /></label>
            <label>색상<input value={nf.color} onChange={nfSet("color")} placeholder="예) 핑크/민트" className={input} /></label>
            <label>도매가 *<input value={nf.basePrice} onChange={nfSet("basePrice")} inputMode="numeric" placeholder="예) 13000" className={input} /></label>
            <label>수량<input value={nf.stock} onChange={nfSet("stock")} inputMode="numeric" className={input} /></label>
            <label className="md:col-span-3">사이즈 * (추가금은 괄호에)
              <input value={nf.sizes} onChange={nfSet("sizes")} placeholder="예) S/M/L/XL/JS(+2000)/JM(+2000)  또는  FREE" className={input} />
            </label>
            <label>카테고리 (비우면 상품명으로 자동)<input value={nf.category} onChange={nfSet("category")} placeholder="예) 상의" className={input} /></label>
            <label>계절 (겨울 등, 비워도 됨)<input value={nf.season} onChange={nfSet("season")} className={input} /></label>
            <label>상품코드 (비우면 자동)<input value={nf.code} onChange={nfSet("code")} placeholder="영문·숫자" className={input} /></label>
            <label className="md:col-span-3">상품 사진 (여러 장 가능, 한 장 10MB까지)
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="mt-1 block w-full text-sm" />
              {files.length > 0 && <span className="text-xs text-brand-muted">{files.length}장 선택됨</span>}
            </label>
          </div>
          <button type="submit" disabled={busy}
            className="mt-4 rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
            {busy ? "등록 중..." : "상품 등록하기"}
          </button>
        </form>
      )}

      {edit && (
        <div className="mt-5 rounded-2xl border border-brand-coral bg-white p-5 text-sm">
          <p className="font-bold">{edit.code} 수정 <span className="font-normal text-brand-muted">· {edit.name}</span></p>
          <div className="mt-3 grid gap-3 md:grid-cols-4">
            <label>색상<input value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} className={input} /></label>
            <label>도매가<input value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} inputMode="numeric" className={input} /></label>
            <label>수량 (0이면 품절)<input value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} inputMode="numeric" className={input} /></label>
            <label className="md:col-span-4">사이즈 (추가금은 괄호에)
              <input value={edit.sizes} onChange={(e) => setEdit({ ...edit, sizes: e.target.value })} placeholder="예) S/M/L/XL/JS(+2000)" className={input} />
            </label>
          </div>
          <p className="mt-3 text-xs text-brand-muted">색상 · 사이즈별 품절은 목록의 「옵션 품절/입고」 버튼에서 바꿉니다.</p>
          <div className="mt-4 space-x-2">
            <button type="button" onClick={save} disabled={busy} className="rounded-full bg-brand-coral px-5 py-2 text-xs font-bold text-white disabled:opacity-40">저장</button>
            <button type="button" onClick={() => setEdit(null)} className="rounded-full border border-brand-cream px-5 py-2 text-xs font-bold">취소</button>
          </div>
        </div>
      )}

      {optModal && rows.find((r) => r.code === optModal) && (
        <SoldOutModal
          key={optModal + (rows.find((r) => r.code === optModal)?.sold_out_options?.join(",") ?? "")}
          product={rows.find((r) => r.code === optModal)!}
          onClose={() => setOptModal(null)}
          onSaved={load}
        />
      )}

      <div className="mt-6 flex items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="코드 · 상품명 · 브랜드 · 색상 검색"
          className="w-full max-w-sm rounded-full border border-brand-cream bg-white px-5 py-2 text-sm outline-none focus:border-brand-coral" />
        <span className="text-xs text-brand-muted">{shown.length}개</span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-2xl border border-brand-cream bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-brand-cream/60 text-xs text-brand-muted">
            <tr>
              <th className="w-10 px-3 py-3">
                <input type="checkbox" aria-label="전체 선택"
                  checked={shown.length > 0 && shown.every((p) => picked.includes(p.code))}
                  onChange={(e) => setPicked(e.target.checked ? Array.from(new Set([...picked, ...shown.map((p) => p.code)])) : picked.filter((c) => !shown.some((p) => p.code === c)))} />
              </th>
              <th className="px-3 py-3">코드</th><th className="px-3 py-3">상품명</th>
              <th className="px-3 py-3">색상</th><th className="px-3 py-3">도매가</th>
              <th className="px-3 py-3">사이즈</th><th className="px-3 py-3">수량</th>
              <th className="px-3 py-3">처리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-cream">
            {shown.map((p) => (
              <tr key={p.code} className={picked.includes(p.code) ? "bg-brand-cream/40" : ""}>
                <td className="px-3 py-3">
                  <input type="checkbox" aria-label={`${p.code} 선택`} checked={picked.includes(p.code)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, p.code] : picked.filter((c) => c !== p.code))} />
                </td>
                <td className="px-3 py-3 font-semibold">{p.code}</td>
                <td className="px-3 py-3">
                  <span className="text-xs text-brand-coral">[{p.brand}]</span> {p.name}
                  <div className="text-xs text-brand-muted">{p.category} · 사진 {p.image_count}장</div>
                </td>
                <td className="px-3 py-3 text-xs">
                  {splitColors(p.color).length === 0 ? "-" : splitColors(p.color).map((c) => (
                    <span key={c} className={`mr-1 ${p.sizes.every(([s]) => optSold(p, c, s)) ? "text-red-700 line-through" : ""}`}>{c}</span>
                  ))}
                </td>
                <td className="px-3 py-3">{p.base_price.toLocaleString("ko-KR")}원</td>
                <td className="max-w-48 px-3 py-3 text-xs">
                  {p.sizes.map(([s, e]) => (
                    <span key={s} className={`mr-1 inline-block ${(splitColors(p.color).length ? splitColors(p.color) : [""]).every((c) => optSold(p, c, s)) ? "text-red-700 line-through" : ""}`}>
                      {e ? `${s}(+${e})` : s}
                    </span>
                  ))}
                  {(p.sold_out_options?.length ?? 0) > 0 && (
                    <div className="mt-1 text-red-700">품절 옵션 {p.sold_out_options.length}개</div>
                  )}
                </td>
                <td className="px-3 py-3">{p.sold_out ? <b className="text-brand-coral">품절</b> : `${p.stock}개`}</td>
                <td className="space-x-1 whitespace-nowrap px-3 py-3">
                  <button type="button" onClick={() => openEdit(p)} className="rounded-full border border-brand-cream px-3 py-1 text-xs font-bold">수정</button>
                  <button type="button" onClick={() => setOptModal(p.code)} className="rounded-full border border-brand-coral px-3 py-1 text-xs font-bold text-brand-coral">옵션 품절/입고</button>
                  <button type="button" onClick={() => toggleSoldOut(p)} className="rounded-full border border-brand-cream px-3 py-1 text-xs font-bold">{p.sold_out ? "판매 재개" : "품절"}</button>
                  <button type="button" onClick={() => remove(p)} className="rounded-full border border-red-300 px-3 py-1 text-xs font-bold text-red-700">삭제</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-6 text-center text-sm text-brand-muted">상품이 없습니다.</p>}
      </div>

      {picked.length > 0 && (() => {
        const sel = rows.filter((p) => picked.includes(p.code));
        const inStock = sel.filter((p) => !p.sold_out);
        const btn = "rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-bold text-brand-charcoal disabled:opacity-40";
        return (
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-cream bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-sm font-bold text-brand-charcoal">{sel.length}개 선택됨</span>
              <button type="button" disabled={busy || inStock.length === 0} className={btn}
                onClick={() => bulk("soldout", inStock.map((p) => p.code))}>품절({inStock.length})</button>
              <button type="button" disabled={busy || sel.length === 0} className={btn}
                onClick={() => bulk("restock", sel.map((p) => p.code))}>재입고({sel.length})</button>
              <button type="button" disabled={busy} className={`${btn} border-red-300 text-red-700`}
                onClick={() => bulk("delete", sel.map((p) => p.code))}>삭제({sel.length})</button>
              <button type="button" onClick={() => setPicked([])} className={btn}>선택 해제</button>
            </div>
          </div>
        );
      })()}
    </main>
  );
}
