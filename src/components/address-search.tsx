"use client";

import { useEffect, useRef, useState } from "react";

// 카카오(다음) 우편번호 서비스: 승인 키 없이 쓸 수 있는 도로명 주소 검색창
type PostcodeData = { roadAddress: string; jibunAddress: string; buildingName: string; zonecode: string };
type DaumNS = {
  Postcode: new (o: {
    oncomplete: (d: PostcodeData) => void;
    width: string;
    height: string;
  }) => { embed: (el: HTMLElement) => void };
};
declare global {
  interface Window { daum?: DaumNS }
}

// 2026-12-20 부터 t1.daumcdn.net 은 쓸 수 없고 t1.kakaocdn.net 으로 바뀐다 (카카오 우편번호 서비스 안내)
const SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
let loading: Promise<void> | null = null;

function loadPostcode(): Promise<void> {
  if (window.daum?.Postcode) return Promise.resolve();
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { loading = null; s.remove(); reject(new Error("load")); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export default function AddressSearch({
  onSelect, className,
}: {
  onSelect: (roadAddress: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef(onSelect);
  useEffect(() => { pick.current = onSelect; });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadPostcode()
      .then(() => {
        const el = box.current;
        if (cancelled || !el || !window.daum) return;
        el.innerHTML = "";
        new window.daum.Postcode({
          width: "100%",
          height: "100%",
          oncomplete: (d) => {
            const road = (d.roadAddress || "").trim();
            if (!road) { setErr("도로명 주소가 없는 주소입니다. 다른 주소를 골라 주세요."); return; }
            pick.current(d.buildingName ? `${road} (${d.buildingName})` : road);
            setOpen(false);
          },
        }).embed(el);
      })
      .catch(() => setErr("주소 검색을 불러오지 못했습니다. 인터넷 연결을 확인하거나 주소를 직접 입력해 주세요."));
    return () => { cancelled = true; };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => { setErr(""); setOpen(true); }}
        className={className ?? "shrink-0 rounded-xl bg-brand-charcoal px-4 text-sm font-bold text-white"}>
        주소 검색
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="주소 검색"
            className="flex h-[30rem] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-brand-cream px-4 py-2.5">
              <b className="text-sm text-brand-charcoal">주소 검색</b>
              <button type="button" onClick={() => setOpen(false)} aria-label="닫기"
                className="rounded-lg border border-brand-cream px-2.5 py-0.5 text-lg leading-none text-brand-muted">×</button>
            </div>
            {err && <p className="bg-red-50 px-4 py-2 text-xs font-semibold text-red-700">{err}</p>}
            <div ref={box} className="min-h-0 flex-1" />
          </div>
        </div>
      )}
    </>
  );
}
