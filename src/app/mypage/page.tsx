import Link from "next/link";
import { redirect } from "next/navigation";
import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import PaymentNotice from "@/components/payment-notice";
import ProfileForm from "@/components/profile-form";

export const instant = false;

export default async function MyPage() {
  await db();
  const session = await getSession();
  if (!session) redirect("/login");

  const orders = (
    await pool.query(
      `SELECT o.id, o.status, o.total, o.created_at, o.delivery_method, o.shipping_fee, o.recv_name, o.recv_phone, o.recv_addr,
              (SELECT json_agg(json_build_object('name', oi.name, 'size', oi.size, 'color', oi.color, 'qty', oi.qty, 'unit_price', oi.unit_price))
               FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM orders o WHERE o.member_id = $1 ORDER BY o.id DESC LIMIT 30`,
      [session.id]
    )
  ).rows as unknown as {
    id: number; status: string; total: number; created_at: string;
    delivery_method: string; shipping_fee: number; recv_name: string; recv_phone: string; recv_addr: string;
    items: { name: string; size: string; color?: string; qty: number; unit_price: number }[] | null;
  }[];

  const pr = (
    await pool.query("SELECT recv_name, phone, email, addr_road, addr_detail FROM members WHERE id = $1", [session.id])
  ).rows[0];
  const profile = {
    recvName: pr?.recv_name ?? "", phone: pr?.phone ?? "", email: pr?.email ?? "",
    addrRoad: pr?.addr_road ?? "", addrDetail: pr?.addr_detail ?? "",
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">마이페이지</h1>
      <div className="mt-4 rounded-2xl border border-brand-cream bg-white p-6 text-sm">
        <p className="font-bold">{session.name} ({session.username})</p>
        <p className="mt-1 text-brand-muted">회원 상태: {session.status === "approved" ? "도매 승인 회원" : session.status === "pending" ? "승인 대기 중" : session.status}</p>
        {session.status !== "approved" && (
          <p className="mt-2 text-brand-muted">승인 완료 후 도매 가격과 주문이 가능합니다.</p>
        )}
      </div>

      <ProfileForm initial={profile} />

      {orders.some((o) => o.status === "신규 주문") && (
        <div className="mt-6">
          <PaymentNotice compact />
        </div>
      )}

      <h2 className="mt-10 text-lg font-extrabold text-brand-charcoal">주문내역</h2>
      {orders.length === 0 ? (
        <p className="mt-3 text-sm text-brand-muted">주문 내역이 없습니다.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-brand-cream bg-white px-5 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-bold">주문번호 {o.id}</span>
                <span className="text-xs text-brand-muted">{String(o.created_at).slice(0, 16).replace("T", " ")} · {o.status}</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-brand-muted">
                {(o.items ?? []).map((it, i) => (
                  <li key={i}>{it.name} · {it.size}{it.color ? ` · ${it.color}` : ""} · {it.qty}개 · {it.unit_price.toLocaleString("ko-KR")}원</li>
                ))}
              </ul>
              {o.delivery_method && (
                <p className="mt-2 text-xs text-brand-muted">
                  배송: <b>{o.delivery_method}</b>
                  {o.recv_addr ? ` · ${o.recv_name} ${o.recv_phone} · ${o.recv_addr}` : ""}
                </p>
              )}
              <p className="mt-2 text-xs text-brand-muted">
                상품 {o.total.toLocaleString("ko-KR")}원 + 배송비 {o.shipping_fee.toLocaleString("ko-KR")}원
              </p>
              <p className="mt-1 font-extrabold">{(o.total + o.shipping_fee).toLocaleString("ko-KR")}원</p>
            </div>
          ))}
        </div>
      )}
      <Link href="/products" className="mt-6 inline-block text-sm font-bold text-brand-coral">상품 계속 보기</Link>
    </main>
  );
}
