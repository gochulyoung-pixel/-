"use client";

import { useEffect, useState } from "react";

export default function VisitorCount() {
  const [c, setC] = useState<{ today: number; total: number } | null>(null);

  useEffect(() => {
    fetch("/api/visit", { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setC(d))
      .catch(() => {});
  }, []);

  if (!c) return null;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs text-brand-muted">
      <span>오늘 <b className="text-brand-charcoal">{c.today.toLocaleString()}</b></span>
      <span aria-hidden>·</span>
      <span>전체 <b className="text-brand-charcoal">{c.total.toLocaleString()}</b></span>
    </p>
  );
}
