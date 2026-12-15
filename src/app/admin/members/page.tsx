"use client";

import { useCallback, useEffect, useState } from "react";

type M = {
  id: number; username: string; name: string; company: string; biz_no: string;
  phone: string; status: string; role: string; created_at: string; has_doc?: boolean;
};

export default function AdminMembersPage() {
  const [rows, setRows] = useState<M[]>([]);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/members");
    if (res.ok) setRows(await res.json());
    else setErr((await res.json()).error ?? "불러오기 실패");
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(id: number, status: string) {
    await fetch("/api/admin/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  const label: Record<string, string> = {
    pending: "승인 대기", approved: "승인됨", rejected: "거절", suspended: "정지",
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">회원 및 거래처 관리</h1>
      <p className="mt-1 text-sm text-brand-muted">사업자 정보를 확인하고 승인하면 도매 가격이 해당 회원에게 표시됩니다.</p>
      {err && <p className="mt-2 text-sm font-semibold text-brand-coral">{err}</p>}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-brand-cream bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-brand-cream/60 text-xs text-brand-muted">
            <tr>
              <th className="px-4 py-3">아이디</th><th className="px-4 py-3">이름</th>
              <th className="px-4 py-3">상호명</th><th className="px-4 py-3">사업자등록증</th>
              <th className="px-4 py-3">연락처</th><th className="px-4 py-3">상태</th>
              <th className="px-4 py-3">처리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-cream">
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-semibold">{m.username}{m.role === "admin" ? " (관리자)" : ""}</td>
                <td className="px-4 py-3">{m.name}</td>
                <td className="px-4 py-3">{m.company}</td>
                <td className="px-4 py-3">
                  {m.has_doc ? (
                    <a href={`/api/admin/members/doc?id=${m.id}`} target="_blank" rel="noreferrer"
                      className="font-bold text-brand-coral underline">사진 보기</a>
                  ) : (m.biz_no || "-")}
                </td>
                <td className="px-4 py-3">{m.phone}</td>
                <td className="px-4 py-3">{label[m.status] ?? m.status}</td>
                <td className="space-x-2 px-4 py-3">
                  {m.role !== "admin" && (
                    <>
                      <button type="button" onClick={() => setStatus(m.id, "approved")} className="rounded-full bg-brand-coral px-3 py-1 text-xs font-bold text-white">승인</button>
                      <button type="button" onClick={() => setStatus(m.id, "rejected")} className="rounded-full border border-brand-cream px-3 py-1 text-xs font-bold text-brand-charcoal">거절</button>
                      <button type="button" onClick={() => setStatus(m.id, "suspended")} className="rounded-full border border-brand-cream px-3 py-1 text-xs font-bold text-brand-charcoal">정지</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
