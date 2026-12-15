"use client";

import { useState } from "react";
import AddressSearch from "./address-search";

type Profile = { recvName: string; phone: string; email: string; addrRoad: string; addrDetail: string };

const input =
  "mt-1 w-full rounded-xl border border-brand-cream bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-coral";

export default function ProfileForm({ initial }: { initial: Profile }) {
  const [p, setP] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const incomplete = !initial.addrRoad || !initial.addrDetail || !initial.email || !initial.recvName;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch("/api/me", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(res.ok
      ? { ok: true, text: "저장했습니다. 택배발송 주문 때 이 정보가 자동으로 입력됩니다." }
      : { ok: false, text: data.error ?? "저장하지 못했습니다." });
  }

  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <form onSubmit={save} className="mt-6 rounded-2xl border border-brand-cream bg-white p-6 text-sm">
      <p className="font-extrabold text-brand-charcoal">배송 정보</p>
      <p className={`mt-1 text-xs ${incomplete ? "font-bold text-brand-coral" : "text-brand-muted"}`}>
        {incomplete
          ? "배송 정보가 아직 다 등록되지 않았습니다. 등록하면 택배발송 주문 때 자동으로 입력됩니다."
          : "택배발송을 고르면 이 정보가 주문서에 자동으로 입력됩니다."}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">받는 분 (이름/상호명)<input value={p.recvName} onChange={set("recvName")} className={input} /></label>
        <label className="block">연락처<input value={p.phone} onChange={set("phone")} inputMode="tel" placeholder="010-0000-0000" className={input} /></label>
        <label className="block sm:col-span-2">메일 주소<input type="email" value={p.email} onChange={set("email")} placeholder="abc@naver.com" className={input} /></label>
        <label className="block sm:col-span-2">도로명 주소 (건물번호까지)
          <div className="mt-1 flex gap-2">
            <input value={p.addrRoad} onChange={set("addrRoad")} placeholder="주소 검색을 눌러 고르세요"
              className={input.replace("mt-1 ", "")} />
            <AddressSearch onSelect={(road) => setP((cur) => ({ ...cur, addrRoad: road }))} />
          </div>
        </label>
        <label className="block sm:col-span-2">상세 주소 (동·호수까지)
          <input value={p.addrDetail} onChange={set("addrDetail")} placeholder="예: 101동 1203호" className={input} />
        </label>
      </div>
      <button type="submit" disabled={busy}
        className="mt-4 rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
        {busy ? "저장 중..." : "배송 정보 저장"}
      </button>
      {msg && (
        <p className={`mt-3 rounded-xl px-4 py-2 text-xs font-semibold ${msg.ok ? "bg-brand-cream text-brand-charcoal" : "bg-red-50 text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
