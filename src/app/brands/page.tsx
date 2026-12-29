import Link from "next/link";
import { pool, db } from "@/lib/db";
import { KO_INDEX, brandIndex, compareBrands } from "@/lib/brand";

export const instant = false;

export const metadata = {
  title: "아동복 도매 브랜드 모음",
  description: "인기 아동복·유아복·애기옷 브랜드를 가나다순, A-Z로 찾아보세요. 꼬마깜뽀에서 브랜드별 도매 신상품을 확인할 수 있습니다.",
  alternates: { canonical: "/brands" },
};

type Row = { name: string; cnt: number; has_new: boolean };

export default async function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<{ idx?: string }>;
}) {
  await db();
  const { idx } = await searchParams;
  const active = (idx ?? "").trim();

  const rows = (
    await pool.query(
      `SELECT b.name, count(p.id)::int AS cnt,
              COALESCE(bool_or(p.created_at > now() - interval '7 days'), false) AS has_new
       FROM brands b LEFT JOIN products p ON p.brand = b.name AND p.visible
       GROUP BY b.name`
    )
  ).rows as unknown as Row[];
  rows.sort((a, b) => compareBrands(a.name, b.name));

  const shown = rows.filter((r) => {
    if (!active) return true;
    if (active === "new") return r.has_new;
    if (active === "az") return /^[A-Z]$/.test(brandIndex(r.name));
    return brandIndex(r.name) === active;
  });

  const tab = (value: string, label: string, extra = "") => (
    <Link key={value} href={value ? `/brands?idx=${encodeURIComponent(value)}` : "/brands"}
      className={`rounded px-3 py-1 text-sm font-bold ${active === value ? "bg-brand-charcoal text-white" : "text-brand-charcoal hover:bg-brand-cream"} ${extra}`}>
      {label}
    </Link>
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-center text-2xl font-extrabold text-brand-charcoal">브랜드</h1>
      <p className="mt-1 text-center text-sm text-brand-muted">
        브랜드를 눌러 그 브랜드의 상품을 모두 확인하세요.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-1 border-y border-brand-cream py-3">
        {tab("", "전체")}
        {tab("az", "A-Z")}
        {KO_INDEX.map((k) => tab(k, k))}
        {tab("new", "신규", "text-red-700")}
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm md:grid-cols-5 lg:grid-cols-6">
        {shown.map((b) => (
          <li key={b.name}>
            <Link href={`/products?b=${encodeURIComponent(b.name)}`}
              className="text-brand-charcoal hover:text-brand-coral">
              {b.name}
              {b.cnt > 0 && <span className="ml-1 text-xs text-brand-muted">({b.cnt})</span>}
              {b.has_new && <span className="ml-1 text-[10px] font-extrabold italic text-red-700">NEW</span>}
            </Link>
          </li>
        ))}
      </ul>

      {shown.length === 0 && (
        <p className="mt-10 text-center text-sm text-brand-muted">해당하는 브랜드가 없습니다.</p>
      )}
    </main>
  );
}
