"use client";

import { useCallback, useEffect, useState } from "react";

type O = {
  id: number; username: string; status: string; total: number; created_at: string;
  delivery_method?: string; shipping_fee?: number; recv_name?: string; recv_phone?: string; recv_addr?: string;
  items: { name: string; size: string; color?: string; qty: number; unit_price: number }[] | null;
};

const statuses = ["신규 주문", "주문 확인", "상품 준비", "배송 준비", "배송 중", "배송 완료", "취소"];

export default function AdminOrdersPage() {
  const [rows, setRows] = useState<O[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/orders");
    if (res.ok) setRows(await res.json());
    else setErr((await res.json()).error ?? "불러오기 실패");
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(id: number, status: string) {
    await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">주문 및 배송 관리</h1>
      <p className="mt-1 text-sm text-brand-muted">주문 상태를 바꾸면 회원 마이페이지에도 바로 표시됩니다.</p>
      <a href="/api/admin/orders/excel?new=1" className="mt-3 inline-block rounded-full bg-brand-coral px-5 py-2 text-sm font-bold text-white">
        신규 주문 전체 엑셀로 저장
      </a>
      {err && <p className="mt-2 text-sm font-semibold text-brand-coral">{err}</p>}
      <div className="mt-6 space-y-3">
        {rows.map((o) => (
          <div key={o.id} className="rounded-2xl border border-brand-cream bg-white px-5 py-4 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold">주문번호 {o.id}</span>
              <span className="text-xs text-brand-muted">{o.username}</span>
              <span className="text-xs text-brand-muted">{String(o.created_at).slice(0, 16).replace("T", " ")}</span>
              <span className="ml-auto font-extrabold">{(o.total + (o.shipping_fee ?? 0)).toLocaleString("ko-KR")}원</span>
            </div>
            <p className="mt-2 text-xs text-brand-charcoal">
              <b>{o.delivery_method || "배송 방법 없음(이전 주문)"}</b>
              {o.recv_addr ? ` · ${o.recv_name} ${o.recv_phone} · ${o.recv_addr}` : ""}
              <span className="text-brand-muted"> · 상품 {o.total.toLocaleString("ko-KR")}원 + 배송비 {(o.shipping_fee ?? 0).toLocaleString("ko-KR")}원</span>
            </p>
            <ul className="mt-2 space-y-1 text-xs text-brand-muted">
              {(o.items ?? []).map((it, i) => (
                <li key={i}>{it.name} · {it.size}{it.color ? ` · ${it.color}` : ""} · {it.qty}개 · {it.unit_price.toLocaleString("ko-KR")}원</li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`/api/admin/orders/excel?id=${o.id}`} className="rounded-full border border-brand-coral px-3 py-1 text-xs font-bold text-brand-coral">
                주문서 엑셀 저장
              </a>
              {statuses.map((s) => (
                <button key={s} type="button" onClick={() => setStatus(o.id, s)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${o.status === s ? "bg-brand-coral text-white" : "border border-brand-cream text-brand-charcoal"}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-brand-muted">주문이 없습니다.</p>}
      </div>
    </main>
  );
}
