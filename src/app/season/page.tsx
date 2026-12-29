import Link from "next/link";
import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatWon } from "@/lib/site";
import { SEASONS, currentSeason } from "@/lib/season";
import NewBadge from "@/components/new-badge";

export const instant = false;

export const metadata = {
  title: "시즌 기획전 · 봄 여름 가을 겨울 아동복 도매",
  description: "봄·여름·가을·겨울 시즌별 아동복 도매 기획전. 계절에 맞는 유아복·애기옷 신상을 꼬마깜뽀에서 만나보세요.",
  alternates: { canonical: "/season" },
};

type P = {
  code: string; name: string; brand: string; category: string; base_price: number;
  images: string[]; sold_out: boolean; is_new: boolean;
};

export default async function SeasonPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string }>;
}) {
  await db();
  const { s } = await searchParams;
  const session = await getSession();
  const approved = !!session && session.status === "approved";

  const countRows = (
    await pool.query("SELECT season, count(*)::int AS c FROM products WHERE visible AND season <> '' GROUP BY season")
  ).rows as { season: string; c: number }[];
  const counts = new Map(countRows.map((r) => [r.season, r.c]));

  // 고른 계절이 없으면 지금 계절, 그 계절에 상품이 없으면 상품이 있는 계절
  let active = SEASONS.includes(String(s)) ? String(s) : currentSeason();
  if (!s && !(counts.get(active) ?? 0)) {
    active = SEASONS.find((x) => (counts.get(x) ?? 0) > 0) ?? active;
  }

  const products = (
    await pool.query(
      `SELECT code, name, brand, category, base_price, images, sold_out,
              (created_at > now() - interval '7 days') AS is_new
       FROM products WHERE visible AND season = $1 ORDER BY id DESC LIMIT 120`,
      [active]
    )
  ).rows as unknown as P[];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-center text-2xl font-extrabold text-brand-charcoal">시즌 기획전</h1>
      <p className="mt-1 text-center text-sm text-brand-muted">
        ZIP 파일 이름에 적힌 계절(봄·여름·가을·겨울)에 따라 상품이 자동으로 모입니다.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SEASONS.map((x) => (
          <Link key={x} href={`/season?s=${encodeURIComponent(x)}`}
            className={`rounded-full px-5 py-2 text-sm font-bold ${active === x ? "bg-brand-charcoal text-white" : "border border-brand-cream bg-white text-brand-charcoal"}`}>
            {x} <span className="text-xs opacity-70">{counts.get(x) ?? 0}</span>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-5">
        {products.map((p) => (
          <Link key={p.code} href={`/products/${p.code}`} className="block">
            <div className="relative overflow-hidden rounded-lg bg-brand-cream/70">
              {p.images && p.images.length > 0 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/img/${p.code}/${p.images[0]}`} alt={p.name} className="aspect-square w-full object-cover" />
              ) : (
                <div className="flex aspect-square items-center justify-center text-xs text-brand-muted">상품 사진 준비중</div>
              )}
              {p.is_new && <NewBadge />}
            </div>
            <p className="mt-2 text-sm font-bold text-brand-charcoal">
              <span className="text-brand-coral">[{p.brand}]</span> {p.name}
              {p.sold_out ? <span className="ml-1 text-xs text-brand-muted">(품절)</span> : null}
            </p>
            <p className="mt-0.5 text-xs text-brand-muted">{p.category} · {p.code}</p>
            <p className="mt-1 text-sm font-extrabold text-brand-charcoal">
              {approved ? formatWon(p.base_price) : formatWon(null)}
            </p>
          </Link>
        ))}
      </div>

      {products.length === 0 && (
        <p className="mt-10 text-center text-sm text-brand-muted">
          아직 {active} 상품이 없습니다. 파일 이름에 「{active}」이 들어간 ZIP을 올리면 자동으로 채워집니다.
        </p>
      )}
    </main>
  );
}
