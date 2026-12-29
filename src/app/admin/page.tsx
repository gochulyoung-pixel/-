"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Overview = Record<string, number>;

const menu = [
  ["/admin/members", "회원 및 거래처 관리"],
  ["/admin/upload", "통합 상품 일괄 업로드"],
  ["/admin/products", "상품 및 도매가 관리"],
  ["/admin/brands", "브랜드 관리 (일괄 등록)"],
  ["/admin/orders", "주문 및 배송 관리"],
  ["/admin/chats", "실시간 상담 관리"],
  ["/admin/guides", "필독사항 관리 (안내 글쓰기)"],
  ["/admin/notices", "공지사항 관리"],
  ["/admin/push", "신상 알림 보내기"],
  ["/admin/password", "관리자 비밀번호 변경"],
];

export default function AdminPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/admin/overview").then(async (r) => {
      if (r.ok) setData(await r.json());
      else setErr((await r.json()).error ?? "불러오기 실패");
    });
    const t = setInterval(() => {
      fetch("/api/admin/overview").then(async (r) => { if (r.ok) setData(await r.json()); });
    }, 10000);
    return () => clearInterval(t);
  }, []);

  const cards: [string, string, number | undefined][] = [
    ["신규 주문", "오늘 접수된 주문", data?.newOrders],
    ["배송 중", "준비 포함 진행 건", data?.shipping],
    ["승인 대기 회원", "확인이 필요한 회원", data?.pendingMembers],
    ["등록 상품", "현재 노출 상품 수", data?.products],
    ["품절 상품", "품절 처리된 상품", data?.soldOut],
    ["미답변 상담", "답변 대기 중인 문의", data?.openChats],
    ["최근 업로드", "완료된 ZIP 등록", data?.doneUploads],
    ["업로드 오류", "실패한 상품 항목", data?.uploadErrors],
  ];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">관리자 대시보드</h1>
      {err && <p className="mt-2 text-sm font-semibold text-brand-coral">{err}</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([title, desc, value]) => (
          <div key={title} className="rounded-2xl border border-brand-cream bg-white p-4">
            <p className="text-xs text-brand-muted">{desc}</p>
            <p className="mt-1 text-2xl font-extrabold text-brand-charcoal">{value ?? "-"}</p>
            <p className="mt-1 text-xs font-semibold text-brand-coral">{title}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-extrabold text-brand-charcoal">작업 메뉴</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {menu.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-2xl border border-brand-cream bg-white px-5 py-4 text-sm font-bold text-brand-charcoal hover:border-brand-coral">
            {label}
          </Link>
        ))}
      </div>
      <div className="mt-6 rounded-2xl bg-brand-cream p-6 text-sm text-brand-charcoal">
        <p className="font-bold">통합 상품 일괄 업로드 (최우선 기능)</p>
        <p className="mt-2 text-brand-muted">상품 이미지 폴더와 엑셀 단가표를 하나의 ZIP으로 올리면 상품코드 기준으로 자동 연결되어 사진 · 기본 도매가 · 사이즈별 추가금액이 함께 등록됩니다.</p>
      </div>
    </main>
  );
}
