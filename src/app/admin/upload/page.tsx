"use client";

import { useState } from "react";
import { upload as blobUpload } from "@vercel/blob/client";

type Row = {
  code: string; name: string; brand: string; basePrice: number;
  sizes: [string, number][]; images: string[]; errors: string[]; exists: boolean; color?: string;
};

type Job = { jobId: number; season?: string; total: number; valid: number; errorCount: number; rows: Row[] };

export default function AdminUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [imageMode, setImageMode] = useState("replace");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  async function upload() {
    if (!file) return;
    setBusy(true); setErr(""); setMsg(""); setJob(null); setProgress(null);
    try {
      // Vercel 이면 ZIP 을 사진 보관함으로 바로 올린다 (서버는 한 번에 4.5MB 까지만 받기 때문)
      const mode = await fetch("/api/admin/upload/blob").then((r) => (r.ok ? r.json() : { blob: false })).catch(() => ({ blob: false }));
      let res: Response;
      if (mode.blob) {
        const rand = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
        const pathname = `uploads/${rand}.zip`;
        setProgress(0);
        if (mode.r2) {
          // R2: 받은 임시 주소로 브라우저가 ZIP 을 바로 올린다
          const pre = await fetch("/api/admin/upload/blob", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pathname }),
          }).then((r) => r.json());
          if (!pre.url) throw new Error(pre.error ?? "업로드 준비에 실패했습니다.");
          await new Promise<void>((resolve, reject) => {
            const x = new XMLHttpRequest();
            x.open("PUT", pre.url);
            x.setRequestHeader("Content-Type", "application/zip");
            x.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
            x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`보관함 오류 (${x.status})`)));
            x.onerror = () => reject(new Error("보관함에 올리지 못했습니다. (네트워크 또는 CORS)"));
            x.send(file);
          });
        } else {
          await blobUpload(pathname, file, {
            access: "private",
            handleUploadUrl: "/api/admin/upload/blob",
            contentType: "application/zip",
            multipart: file.size > 20 * 1024 * 1024,
            onUploadProgress: (p) => setProgress(Math.round(p.percentage)),
          });
        }
        setProgress(100);
        res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pathname, fileName: file.name }),
        });
      } else {
        const fd = new FormData();
        fd.append("zip", file);
        res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      }
      const data = await res.json().catch(() => ({ error: `서버 오류 (${res.status})` }));
      if (res.ok) {
        setJob(data);
        setMsg("✅ 업로드와 분석이 끝났습니다. 아래 미리보기를 확인하고 맨 아래 「전체 상품 및 가격 등록하기」를 눌러 주세요.");
      } else setErr(data.error ?? "업로드에 실패했습니다.");
    } catch (e) {
      setErr(`업로드에 실패했습니다. ${(e as Error).message ?? ""}`);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!job) return;
    setBusy(true);
    const res = await fetch("/api/admin/upload/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: job.jobId, imageMode }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) {
      setMsg(
        `등록 완료: 신규 ${data.created}개, 갱신 ${data.updated}개, 건너뜀 ${data.skipped}개.` +
        (data.photoFails > 0 ? ` (사진 ${data.photoFails}장은 저장하지 못했습니다. 다시 올려 주세요.)` : "") +
        (data.conflicts > 0 ? ` (그 사이 같은 상품코드가 생겨 건너뛴 ${data.conflicts}개는 다시 올려 주세요.)` : "")
      );
      setJob(null);
    } else {
      setErr(data.error ?? "등록에 실패했습니다.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">통합 상품 일괄 업로드</h1>
      <p className="mt-1 text-sm text-brand-muted">
        ZIP 하나에 단가표(.xlsx)와 상품이미지 폴더(폴더명=상품코드)를 함께 넣어 올리면, 상품코드 기준으로 자동 연결되어 사진과 사이즈별 가격이 등록됩니다.
      </p>

      <div className="mt-6 rounded-2xl border border-brand-cream bg-white p-6">
        <p className="text-sm font-bold text-brand-charcoal">① 파일 선택 (ZIP)</p>
        <input type="file" accept=".zip" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-3 block w-full text-sm" />
        <button type="button" onClick={upload} disabled={!file || busy}
          className="mt-4 rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
          {busy ? (progress !== null && progress < 100 ? `올리는 중... ${progress}%` : "올리기 완료! 분석 중...") : "② 올리고 자동 분석하기"}
        </button>
        {busy && progress !== null && (
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-brand-cream" aria-label="올리는 중">
            <div className="h-full bg-brand-coral transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
        {err && <p className="mt-3 text-sm font-semibold text-brand-coral">{err}</p>}
        {msg && <p className="mt-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-bold text-green-800">{msg}</p>}
      </div>

      {job && (
        <div className="mt-6">
          <div className="rounded-2xl bg-brand-cream px-5 py-4 text-sm">
            총 {job.total}개 · 정상 {job.valid}개 · 오류 {job.errorCount}개 (오류 상품은 등록에서 제외됩니다)
            <br />
            {job.season
              ? `파일 이름에서 「${job.season}」을 찾아 상품명 앞에 [${job.season}]을 붙였고, 시즌 기획전 ${job.season}에 등록됩니다.`
              : "파일 이름에 봄·여름·가을·겨울이 없어 계절 표시는 붙이지 않았습니다."}
          </div>
          <p className="mt-4 text-sm font-bold text-brand-charcoal">③ 미리보기</p>
          <div className="mt-2 overflow-x-auto rounded-2xl border border-brand-cream bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-cream/60 text-xs text-brand-muted">
                <tr>
                  <th className="px-4 py-3">코드</th><th className="px-4 py-3">상품명</th>
                  <th className="px-4 py-3">기본가</th><th className="px-4 py-3">사이즈(최종가)</th>
                  <th className="px-4 py-3">이미지</th><th className="px-4 py-3">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-cream">
                {job.rows.map((r) => (
                  <tr key={r.code} className={r.errors.length ? "bg-brand-coral/5" : ""}>
                    <td className="px-4 py-3 font-semibold">{r.code}{r.exists ? " (기존 갱신)" : " (신규)"}</td>
                    <td className="px-4 py-3">
                      {r.name}
                      {r.color && (
                        <span className="block text-xs text-brand-muted">
                          색상 {r.color.split("/").length}가지: {r.color.split("/").join(" · ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{r.basePrice ? r.basePrice.toLocaleString("ko-KR") + "원" : "-"}</td>
                    <td className="px-4 py-3 text-xs">{r.sizes.map(([s, e]) => `${s}: ${(r.basePrice + e).toLocaleString("ko-KR")}`).join(" · ")}</td>
                    <td className="px-4 py-3">{r.images.length}장</td>
                    <td className="px-4 py-3 text-xs">
                      {r.errors.length ? r.errors.join(", ") : "정상"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-2xl border border-brand-cream bg-white p-5 text-sm">
            <p className="font-bold">④ 기존 상품 이미지 처리 방식</p>
            <div className="mt-2 space-y-1">
              {[["replace", "기존 이미지 전체 교체"], ["append", "기존 이미지에 추가"], ["keep", "기존 이미지 유지"]].map(([v, label]) => (
                <label key={v} className="flex items-center gap-2">
                  <input type="radio" checked={imageMode === v} onChange={() => setImageMode(v)} />
                  {label}
                </label>
              ))}
            </div>
            <button type="button" onClick={confirm} disabled={busy}
              className="mt-4 rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40">
              전체 상품 및 가격 등록하기
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
