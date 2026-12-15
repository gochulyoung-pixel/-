"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PaymentNotice from "./payment-notice";
import AddressSearch from "./address-search";
import { CART_KEY, notifyCart } from "@/lib/cart";
import { BASE_FEE, DELIVERY_METHODS, JEJU_EXTRA, isJeju, shippingFee, type DeliveryMethod } from "@/lib/shipping";

type Item = { code: string; name: string; size: string; color?: string; qty: number; unitPrice: number };
type Done = { orderId: number; total: number; shipping: number; grandTotal: number; method: string };

const won = (n: number) => n.toLocaleString("ko-KR") + "원";
const field =
  "mt-1 w-full rounded-xl border border-brand-cream bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-coral";
const METHOD_HINT: Record<DeliveryMethod, string> = {
  "사입삼촌픽업": "사입삼촌이 가져가요 · 배송비 없음",
  "직접픽업": "직접 가지러 와요 · 배송비 없음",
  "택배발송": `택배로 보내요 · 배송비 ${won(BASE_FEE)}`,
};

export default function CartView() {
  const [items, setItems] = useState<Item[]>([]);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [method, setMethod] = useState<DeliveryMethod>("택배발송");
  const [ship, setShip] = useState({ name: "", phone: "", addr: "" });
  // 회원 가입 때 적은 배송 정보: null = 아직 모름(로딩 중 · 로그인 안 함), true = 주소 있음, false = 주소 없음
  const [hasProfileAddr, setHasProfileAddr] = useState<boolean | null>(null);

  // 가입 정보로 받는 분 · 연락처 · 주소를 자동으로 채운다. (손님이 이미 입력했으면 덮어쓰지 않는다)
  useEffect(() => {
    fetch("/api/me").then(async (r) => {
      if (!r.ok) return;
      const p = await r.json();
      const addr = `${p.addrRoad ?? ""} ${p.addrDetail ?? ""}`.trim();
      setHasProfileAddr(!!(p.addrRoad && p.addrDetail));
      setShip((cur) => ({
        name: cur.name || p.recvName || "",
        phone: cur.phone || p.phone || "",
        addr: cur.addr || addr,
      }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("kk_cart");
      setItems(raw ? JSON.parse(raw) : []);
    } catch {
      setItems([]);
    }
  }, []);

  function save(next: Item[]) {
    setItems(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
    notifyCart();
  }

  const goods = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const fee = shippingFee(method, ship.addr); // 화면 미리 보기. 실제 금액은 서버가 다시 계산한다.
  const jeju = method === "택배발송" && isJeju(ship.addr);
  const grand = goods + fee;

  async function order() {
    if (method === "택배발송") {
      if (!ship.name.trim()) return setMsg("받는 분 이름을 입력해 주세요.");
      if (ship.phone.replace(/\D/g, "").length < 9) return setMsg("받는 분 연락처를 정확히 입력해 주세요.");
      if (ship.addr.trim().length < 5) return setMsg("배송 주소를 입력해 주세요.");
    }
    setMsg("주문을 보내는 중입니다...");
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({ code: i.code, size: i.size, color: i.color ?? "", qty: i.qty })),
        delivery: { method, ...ship },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      localStorage.removeItem(CART_KEY);
      notifyCart();
      setItems([]);
      setMsg("");
      setDone(data as Done);
    } else {
      setMsg(data.error ?? "주문에 실패했습니다.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">{done ? "주문 완료" : "장바구니 · 주문서"}</h1>
      {!done && <p className="mt-1 text-sm text-brand-muted">사이즈별 금액과 배송비가 자동으로 계산됩니다.</p>}

      {done ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl bg-brand-cream px-5 py-5 text-sm text-brand-charcoal">
            <p className="text-lg font-extrabold">주문이 접수되었습니다.</p>
            <p className="mt-2">주문번호 <b>{done.orderId}</b> · 배송 방법 <b>{done.method}</b></p>
            <p className="mt-1">상품금액 {won(done.total)} + 배송비 {won(done.shipping)}</p>
            <p className="mt-2 text-base">
              입금하실 금액 <b className="text-lg text-brand-coral">{won(done.grandTotal)}</b>
            </p>
            <p className="mt-1 text-brand-muted">아래 계좌로 입금해 주시면 확인 후 주문이 진행됩니다.</p>
          </div>
          <PaymentNotice />
          <div className="flex gap-2">
            <Link href="/mypage" className="rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white">주문내역 보기</Link>
            <Link href="/products" className="rounded-full border border-brand-coral px-5 py-2.5 text-sm font-bold text-brand-coral">쇼핑 계속하기</Link>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-brand-cream bg-white p-6 text-sm text-brand-muted">
          담은 상품이 없습니다.
          <Link href="/products" className="mt-4 inline-block rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white">상품 보러 가기</Link>
          {msg && <p className="mt-4 font-semibold text-brand-charcoal">{msg}</p>}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((it, idx) => (
            <div key={`${it.code}-${it.size}-${idx}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-cream bg-white px-5 py-4 text-sm">
              <div className="min-w-40">
                <p className="font-bold text-brand-charcoal">{it.name}</p>
                <p className="text-xs text-brand-muted">{it.code} · 사이즈 {it.size}{it.color ? ` · 색상 ${it.color}` : ""}</p>
              </div>
              <input type="number" min={1} value={it.qty}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...it, qty: Math.max(1, Number(e.target.value) || 1) };
                  save(next);
                }}
                className="w-20 rounded-xl border border-brand-cream px-3 py-2" />
              <span className="font-bold">{won(it.unitPrice * it.qty)}</span>
              <button type="button"
                onClick={() => save(items.filter((_, i) => i !== idx))}
                className="ml-auto text-xs font-semibold text-brand-muted hover:text-brand-coral">삭제</button>
            </div>
          ))}

          {/* 배송 방법 */}
          <section className="rounded-2xl border border-brand-cream bg-white p-5 text-sm">
            <p className="font-extrabold text-brand-charcoal">배송 방법</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {DELIVERY_METHODS.map((m) => (
                <label key={m}
                  className={`cursor-pointer rounded-xl border px-4 py-3 ${method === m ? "border-brand-coral bg-brand-ivory" : "border-brand-cream"}`}>
                  <input type="radio" name="delivery" checked={method === m} onChange={() => { setMethod(m); setMsg(""); }} className="mr-2" />
                  <b>{m}</b>
                  <span className="mt-1 block text-xs text-brand-muted">{METHOD_HINT[m]}</span>
                </label>
              ))}
            </div>

            {method === "택배발송" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="font-semibold">받는 분</span>
                  <input value={ship.name} onChange={(e) => setShip({ ...ship, name: e.target.value })} className={field} />
                </label>
                <label className="block">
                  <span className="font-semibold">받는 분 연락처</span>
                  <input value={ship.phone} onChange={(e) => setShip({ ...ship, phone: e.target.value })}
                    inputMode="tel" placeholder="010-0000-0000" className={field} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">배송 주소</span>
                  <div className="mt-1 flex gap-2">
                    <input value={ship.addr} onChange={(e) => setShip({ ...ship, addr: e.target.value })}
                      placeholder="주소 검색 후 동·호수를 이어서 적어 주세요" className={field.replace("mt-1 ", "")} />
                    <AddressSearch onSelect={(road) => setShip((s) => ({ ...s, addr: `${road} ` }))} />
                  </div>
                  {hasProfileAddr === true && (
                    <span className="mt-1 block text-xs text-brand-muted">
                      가입하신 정보가 자동으로 입력되었습니다. 다른 곳으로 보내시려면 고쳐 주세요.
                    </span>
                  )}
                  {hasProfileAddr === false && (
                    <span className="mt-1 block text-xs text-brand-coral">
                      회원정보에 주소가 없습니다. <Link href="/mypage" className="font-bold underline">마이페이지</Link>에 등록하면 다음부터 자동으로 입력됩니다.
                    </span>
                  )}
                  <span className={`mt-1 block text-xs ${jeju ? "font-bold text-brand-coral" : "text-brand-muted"}`}>
                    {jeju
                      ? `제주도 주소로 확인되어 배송비 ${won(BASE_FEE + JEJU_EXTRA)}(기본 ${won(BASE_FEE)} + ${won(JEJU_EXTRA)})이 적용됩니다.`
                      : `제주도 주소는 배송비가 ${won(JEJU_EXTRA)} 더해집니다. (${won(BASE_FEE + JEJU_EXTRA)})`}
                  </span>
                </label>
              </div>
            )}
          </section>

          {/* 금액 */}
          <div className="space-y-1 rounded-2xl bg-brand-cream px-5 py-4 text-sm">
            <div className="flex justify-between"><span>상품금액</span><span>{won(goods)}</span></div>
            <div className="flex justify-between">
              <span>배송비 {method === "택배발송" ? (jeju ? "(제주)" : "(택배)") : `(${method})`}</span>
              <span>{won(fee)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-brand-ivory pt-2">
              <span className="font-bold">총 결제금액</span>
              <span className="text-lg font-extrabold">{won(grand)}</span>
            </div>
          </div>

          <PaymentNotice />
          <button type="button" onClick={order}
            className="w-full rounded-full bg-brand-coral py-3 text-sm font-bold text-white hover:bg-brand-coral/90">
            주문하기
          </button>
          {msg && <p className="text-sm font-semibold text-brand-coral">{msg}</p>}
        </div>
      )}
    </main>
  );
}
