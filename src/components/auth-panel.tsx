"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AddressSearch from "./address-search";
import { shrinkImage } from "@/lib/shrink-image";

export type AuthTab = "login" | "signup" | "find";

const input =
  "mt-1.5 w-full rounded-xl border border-brand-cream bg-white px-4 py-3 text-sm outline-none focus:border-brand-charcoal";
const primary =
  "mt-5 w-full rounded-xl bg-brand-charcoal py-3.5 text-sm font-bold text-white disabled:opacity-40";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block first:mt-0">
      <span className="text-sm font-bold text-brand-charcoal">
        {label}
        {hint && <span className="ml-1 text-xs font-normal text-brand-muted">— {hint}</span>}
      </span>
      {children}
    </label>
  );
}

export default function AuthPanel({
  initialTab = "login",
  onClose,
}: {
  initialTab?: AuthTab;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function go(t: AuthTab) { setTab(t); setMsg(null); }
  const say = (ok: boolean, text: string) => setMsg({ ok, text });

  async function send(path: string, body: BodyInit, json = true) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(path, {
        method: "POST", body,
        headers: json ? { "Content-Type": "application/json" } : undefined,
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, data };
    } catch {
      return { ok: false, data: { error: "서버에 연결할 수 없습니다." } };
    } finally {
      setBusy(false);
    }
  }

  // ── 로그인
  const [lg, setLg] = useState({ username: "", password: "" });
  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    const r = await send("/api/login", JSON.stringify(lg));
    if (!r.ok) return say(false, r.data.error ?? "로그인에 실패했습니다.");
    onClose?.();
    router.push(r.data.role === "admin" ? "/admin" : "/");
    router.refresh();
  }

  // ── 가입 신청
  const emptySu = {
    username: "", company: "", recvName: "", phone: "", email: "", addrRoad: "", addrDetail: "", password: "", password2: "",
  };
  const [su, setSu] = useState(emptySu);
  const [doc, setDoc] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function pick(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    if (f && !/^image\/(jpeg|png|webp|gif)$/.test(f.type)) {
      setDoc(null); setPreview("");
      return say(false, "사업자등록증은 사진 파일(JPG, PNG, WEBP)로 올려 주세요.");
    }
    if (f && f.size > 10 * 1024 * 1024) {
      setDoc(null); setPreview("");
      return say(false, "사진은 10MB까지 올릴 수 있습니다.");
    }
    setMsg(null);
    setDoc(f);
    setPreview(f ? URL.createObjectURL(f) : "");
  }

  async function doSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!doc) return say(false, "사업자등록증 사진을 첨부하세요.");
    const fd = new FormData();
    for (const [k, v] of Object.entries(su)) fd.append(k, v);
    fd.append("doc", await shrinkImage(doc));
    const r = await send("/api/signup", fd, false);
    if (!r.ok) return say(false, r.data.error ?? "가입 신청에 실패했습니다.");
    setSu(emptySu);
    pick(null);
    say(true, "가입 신청이 접수되었습니다. 확인 후 승인되면 도매가가 보입니다. 승인 전에도 로그인할 수 있습니다.");
  }

  // ── 아이디 찾기 · 비밀번호 재설정
  const [mode, setMode] = useState<"id" | "pw">("id");
  const [fd, setFd] = useState({ company: "", phone: "" });
  const [rp, setRp] = useState({ username: "", company: "", phone: "", password: "", password2: "" });

  async function doFindId(e: React.FormEvent) {
    e.preventDefault();
    const r = await send("/api/find-id", JSON.stringify(fd));
    if (!r.ok) return say(false, r.data.error ?? "찾지 못했습니다.");
    say(true, `가입하신 아이디는 「${(r.data.usernames as string[]).join(", ")}」 입니다.`);
  }

  async function doReset(e: React.FormEvent) {
    e.preventDefault();
    const r = await send("/api/reset-password", JSON.stringify(rp));
    if (!r.ok) return say(false, r.data.error ?? "비밀번호를 바꾸지 못했습니다.");
    setRp({ username: "", company: "", phone: "", password: "", password2: "" });
    say(true, "비밀번호를 새로 바꾸었습니다. 로그인 탭에서 새 비밀번호로 로그인하세요.");
  }

  const tabBtn = (t: AuthTab, label: string) => (
    <button key={t} type="button" onClick={() => go(t)}
      className={`flex-1 border-b-2 py-3 text-sm font-bold ${tab === t ? "border-brand-charcoal text-brand-charcoal" : "border-transparent text-brand-muted"}`}>
      {label}
    </button>
  );

  return (
    <div>
      <div className="flex border-b border-brand-cream">
        {tabBtn("login", "로그인")}
        {tabBtn("signup", "가입 신청")}
        {tabBtn("find", "비밀번호 찾기")}
      </div>

      <div className="px-1 pt-5">
        {tab === "login" && (
          <form onSubmit={doLogin}>
            <Field label="아이디">
              <input value={lg.username} onChange={(e) => setLg({ ...lg, username: e.target.value })}
                autoComplete="username" className={input} />
            </Field>
            <Field label="비밀번호">
              <input type="password" value={lg.password} onChange={(e) => setLg({ ...lg, password: e.target.value })}
                autoComplete="current-password" className={input} />
            </Field>
            <button type="submit" disabled={busy || !lg.username || !lg.password} className={primary}>로그인</button>
            <p className="mt-3 text-center text-xs text-brand-muted">
              아이디나 비밀번호가 기억나지 않으면{" "}
              <button type="button" onClick={() => go("find")} className="font-bold underline">여기</button>
              를 누르세요.
            </p>
          </form>
        )}

        {tab === "signup" && (
          <form onSubmit={doSignup}>
            <Field label="아이디" hint="로그인할 때 씁니다 · 영문·숫자 4자 이상">
              <input value={su.username} onChange={(e) => setSu({ ...su, username: e.target.value })}
                placeholder="예: kkoma1234" autoComplete="username" className={input} />
            </Field>
            <Field label="상호" hint="도매에게 보이는 이름">
              <input value={su.company} onChange={(e) => setSu({ ...su, company: e.target.value })} className={input} />
            </Field>
            <Field label="받는 분" hint="택배 받는 분 · 이름 또는 상호명">
              <input value={su.recvName} onChange={(e) => setSu({ ...su, recvName: e.target.value })} className={input} />
            </Field>
            <Field label="연락처">
              <input value={su.phone} onChange={(e) => setSu({ ...su, phone: e.target.value })}
                inputMode="tel" placeholder="010-0000-0000" className={input} />
            </Field>
            <Field label="메일 주소">
              <input type="email" value={su.email} onChange={(e) => setSu({ ...su, email: e.target.value })}
                autoComplete="email" placeholder="예: abc@naver.com" className={input} />
            </Field>
            <Field label="주소" hint="도로명 주소 · 건물번호까지">
              <div className="mt-1.5 flex gap-2">
                <input value={su.addrRoad} onChange={(e) => setSu({ ...su, addrRoad: e.target.value })}
                  placeholder="주소 검색을 눌러 고르세요" className={input.replace("mt-1.5 ", "")} />
                <AddressSearch onSelect={(road) => setSu((s) => ({ ...s, addrRoad: road }))} />
              </div>
              <input value={su.addrDetail} onChange={(e) => setSu({ ...su, addrDetail: e.target.value })}
                placeholder="상세 주소 · 동·호수까지 예: 101동 1203호" className={input} />
              <span className="mt-1 block text-xs text-brand-muted">택배 주문 때 이 주소가 자동으로 입력됩니다. 정확히 적어 주세요.</span>
            </Field>

            <div className="mt-4">
              <span className="text-sm font-bold text-brand-charcoal">
                사업자등록증<span className="ml-1 text-xs font-normal text-brand-muted">— 사진 한 장 (필수)</span>
              </span>
              <button type="button" onClick={() => fileRef.current?.click()}
                className="mt-1.5 flex w-full items-center gap-4 rounded-xl border-2 border-dashed border-brand-cream px-4 py-5 text-left hover:border-brand-charcoal">
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="사업자등록증 미리보기" className="h-16 w-16 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-brand-cream text-2xl text-brand-muted">+</span>
                )}
                <span>
                  <b className="block text-sm text-brand-charcoal">{doc ? doc.name : "사진 고르기"}</b>
                  <span className="text-xs text-brand-muted">
                    {doc ? "다시 누르면 다른 사진으로 바꿀 수 있습니다." : "사업자등록증을 찍은 사진이나 스캔한 그림"}
                  </span>
                </span>
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden
                onChange={(e) => pick(e.target.files?.[0] ?? null)} />
            </div>

            <Field label="비밀번호" hint="6자 이상">
              <input type="password" value={su.password} onChange={(e) => setSu({ ...su, password: e.target.value })}
                autoComplete="new-password" className={input} />
            </Field>
            <Field label="비밀번호 확인">
              <input type="password" value={su.password2} onChange={(e) => setSu({ ...su, password2: e.target.value })}
                autoComplete="new-password" className={input} />
            </Field>
            <button type="submit" disabled={busy} className={primary}>{busy ? "보내는 중..." : "가입 신청하기"}</button>
            <p className="mt-3 text-center text-xs text-brand-muted">
              신청하시면 확인 후 승인해 드립니다. 승인되면 도매가가 보입니다.
            </p>
          </form>
        )}

        {tab === "find" && (
          <div>
            <div className="mb-4 inline-flex overflow-hidden rounded-lg border border-brand-cream text-sm">
              {([["id", "아이디 찾기"], ["pw", "비밀번호 재설정"]] as const).map(([m, label]) => (
                <button key={m} type="button" onClick={() => { setMode(m); setMsg(null); }}
                  className={`px-4 py-1.5 font-bold ${mode === m ? "bg-brand-charcoal text-white" : "text-brand-muted"}`}>
                  {label}
                </button>
              ))}
            </div>

            {mode === "id" ? (
              <form onSubmit={doFindId}>
                <p className="text-xs text-brand-muted">가입할 때 적은 상호와 연락처를 입력하세요.</p>
                <Field label="상호">
                  <input value={fd.company} onChange={(e) => setFd({ ...fd, company: e.target.value })} className={input} />
                </Field>
                <Field label="연락처">
                  <input value={fd.phone} onChange={(e) => setFd({ ...fd, phone: e.target.value })}
                    inputMode="tel" placeholder="010-0000-0000" className={input} />
                </Field>
                <button type="submit" disabled={busy} className={primary}>아이디 찾기</button>
              </form>
            ) : (
              <form onSubmit={doReset}>
                <p className="text-xs text-brand-muted">
                  아이디, 상호, 연락처가 가입 정보와 같으면 새 비밀번호로 바꿀 수 있습니다.
                </p>
                <Field label="아이디">
                  <input value={rp.username} onChange={(e) => setRp({ ...rp, username: e.target.value })} className={input} />
                </Field>
                <Field label="상호">
                  <input value={rp.company} onChange={(e) => setRp({ ...rp, company: e.target.value })} className={input} />
                </Field>
                <Field label="연락처">
                  <input value={rp.phone} onChange={(e) => setRp({ ...rp, phone: e.target.value })}
                    inputMode="tel" placeholder="010-0000-0000" className={input} />
                </Field>
                <Field label="새 비밀번호" hint="6자 이상">
                  <input type="password" value={rp.password} onChange={(e) => setRp({ ...rp, password: e.target.value })}
                    autoComplete="new-password" className={input} />
                </Field>
                <Field label="새 비밀번호 확인">
                  <input type="password" value={rp.password2} onChange={(e) => setRp({ ...rp, password2: e.target.value })}
                    autoComplete="new-password" className={input} />
                </Field>
                <button type="submit" disabled={busy} className={primary}>비밀번호 바꾸기</button>
              </form>
            )}
          </div>
        )}

        {msg && (
          <p className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${msg.ok ? "bg-brand-cream text-brand-charcoal" : "bg-red-50 text-red-700"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </div>
  );
}
