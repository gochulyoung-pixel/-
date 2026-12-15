"use client";

import { AUTH_EVENT } from "./auth-modal-host";
import type { AuthTab } from "./auth-panel";

export default function AuthButton({
  tab, className, children,
}: { tab: AuthTab; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className}
      onClick={() => window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: tab }))}>
      {children}
    </button>
  );
}
