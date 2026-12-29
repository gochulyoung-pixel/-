"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "checking" | "unsupported" | "ios-install" | "off" | "on" | "denied" | "busy";

// 「신상 알림 받기」 버튼. 눌러서 허용하면 새 상품이 올라올 때마다 알림이 온다.
export default function NotifyButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<State>("checking");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      const ua = navigator.userAgent;
      const isIOS = /iPhone|iPad|iPod/.test(ua);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      // 아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있다
      if (isIOS && !standalone) return setState("ios-install");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const sub = await reg.pushManager.getSubscription();
        setState(sub && Notification.permission === "granted" ? "on" : "off");
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  async function turnOn() {
    setState("busy"); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { key } = await fetch("/api/push/key").then((r) => r.json());
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
      const res = await fetch("/api/push/subscribe", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) throw new Error("저장 실패");
      setState("on");
      setMsg("신상 알림을 켰어요! 새 상품이 올라오면 알려드릴게요.");
    } catch {
      setState("off");
      setMsg("알림을 켜지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
    } finally {
      setState("off");
      setMsg("신상 알림을 껐어요.");
    }
  }

  if (state === "checking") return null;
  const base = `rounded-full px-5 py-2.5 text-sm font-bold ${className}`;
  return (
    <div className="text-center md:text-left">
      {state === "off" && (
        <button type="button" onClick={turnOn} className={`${base} bg-indigo-600 text-white hover:bg-indigo-500`}>🔔 신상 알림 받기</button>
      )}
      {state === "busy" && <button type="button" disabled className={`${base} bg-indigo-600/60 text-white`}>잠시만요...</button>}
      {state === "on" && (
        <button type="button" onClick={turnOff} className={`${base} border border-indigo-600 bg-white text-indigo-600`}>🔔 알림 받는 중 (끄기)</button>
      )}
      {state === "denied" && <p className="text-xs font-semibold text-brand-coral">알림이 막혀 있어요. 브라우저 주소창 왼쪽 자물쇠에서 알림을 「허용」으로 바꿔 주세요.</p>}
      {state === "ios-install" && <p className="text-xs font-semibold text-brand-charcoal">아이폰은 먼저 공유 버튼 → 「홈 화면에 추가」 한 뒤, 홈 화면의 꼬마깜뽀 앱을 열어서 알림을 켜 주세요.</p>}
      {state === "unsupported" && <p className="text-xs text-brand-muted">이 브라우저는 알림을 지원하지 않습니다.</p>}
      {msg && <p className="mt-2 text-xs font-semibold text-indigo-600">{msg}</p>}
    </div>
  );
}
