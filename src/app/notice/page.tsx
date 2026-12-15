import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import MembersOnly from "@/components/members-only";

export const instant = false;

export default async function NoticePage() {
  await db();
  // 승인된 회원만 볼 수 있다. 승인 전에는 글을 아예 읽어 오지 않는다.
  const session = await getSession();
  if (!session || session.status !== "approved") {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-extrabold text-brand-charcoal">공지사항</h1>
        <MembersOnly status={session?.status ?? null} what="공지사항" />
      </main>
    );
  }
  const rows = (
    await pool.query("SELECT title, body, created_at FROM notices ORDER BY id DESC LIMIT 50")
  ).rows as unknown as { title: string; body: string; created_at: string }[];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-brand-charcoal">공지사항</h1>
      <p className="mt-1 text-sm text-brand-muted">신상품 입고, 배송, 휴무, 품절 안내입니다.</p>
      <ul className="mt-6 space-y-3">
        {rows.map((n) => (
          <li key={n.title + n.created_at} className="rounded-2xl border border-brand-cream bg-white px-5 py-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-brand-charcoal">{n.title}</span>
              <span className="text-xs text-brand-muted">{String(n.created_at).slice(0, 10)}</span>
            </div>
            {n.body && <p className="mt-2 text-sm text-brand-muted">{n.body}</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}
