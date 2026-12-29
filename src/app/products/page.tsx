import Link from "next/link";
import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { categories, formatWon, NEW_DAYS } from "@/lib/site";
import NewBadge from "@/components/new-badge";

type P = {
  code: string; name: string; brand: string; category: string; base_price: number;
  sizes: [string, number][]; images: string[]; sold_out: boolean; is_new: boolean; day: string;
};

type SearchParams = Promise<{ q?: string; sort?: string; category?: string; b?: string }>;

export const instant = false;

export const metadata = {
  title: "아동복 도매 상품 · 신상 · 인기 상품",
  description: "아동복 도매 신상품과 인기 상품을 한눈에. 애기옷·유아복·베이비 의류 도매를 꼬마깜뽀에서 사업자 전용 도매가로 주문하세요.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await db();
  const { q, sort, category, b } = await searchParams;
  const brandName = (b ?? "").trim();
  const keyword = (q ?? "").trim();
  const cat = (category ?? "").trim();
  const session = await getSession();
  const approved = !!session && session.status === "approved";

  // sort=new 는 최근 NEW_DAYS일 이내 상품만 보여준다
  const onlyNew = sort === "new";
  const order = sort === "name" ? "name" : sort === "best" ? "best" : sort === "brand" ? "brand" : "latest";
  const orderSql =
    order === "name" ? "p.name ASC"
    : order === "best" ? "qty DESC, p.id DESC"
    : order === "brand" ? "p.brand ASC, p.id DESC"
    : "p.id DESC";

  const like = `%${keyword}%`;
  const baseWhere = `p.visible
    AND ($1 = '%%' OR p.name ILIKE $1 OR p.code ILIKE $1 OR p.brand ILIKE $1)
    AND ($2::boolean = false OR p.created_at > now() - ($3 || ' days')::interval)
    AND ($4 = '' OR p.brand = $4)`;
  const baseParams = [like, onlyNew, String(NEW_DAYS), brandName];

  // 카테고리별 상품 개수 (현재 검색 조건 기준)
  const counts = new Map<string, number>();
  const countRows = (
    await pool.query(
      `SELECT p.category, count(*)::int AS c FROM products p WHERE ${baseWhere} GROUP BY p.category`,
      baseParams
    )
  ).rows as { category: string; c: number }[];
  let total = 0;
  for (const r of countRows) { counts.set(r.category, r.c); total += r.c; }

  const products = (
    await pool.query(
      `SELECT p.code, p.name, p.brand, p.category, p.base_price, p.sizes, p.images, p.sold_out,
              (p.created_at > now() - ($3 || ' days')::interval) AS is_new,
              to_char(p.created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS day,
              COALESCE((SELECT SUM(oi.qty) FROM order_items oi WHERE oi.code = p.code), 0)::int AS qty
       FROM products p
       WHERE ${baseWhere} AND ($5 = '' OR p.category = $5)
       ORDER BY ${orderSql} LIMIT 120`,
      [...baseParams, cat]
    )
  ).rows as unknown as P[];

  function href(next: { sort?: string; category?: string }) {
    const sp = new URLSearchParams();
    if (keyword) sp.set("q", keyword);
    if (brandName) sp.set("b", brandName);
    const s = next.sort ?? sort;
    const c = next.category ?? cat;
    if (s) sp.set("sort", s);
    if (c) sp.set("category", c);
    const qs = sp.toString();
    return "/products" + (qs ? `?${qs}` : "");
  }

  // 상품 카드 한 개
  const card = (p: P) => (
    <Link key={p.code} href={`/products/${p.code}`} className="block">
      <div className="relative overflow-hidden rounded-lg bg-brand-cream/70">
        {p.images && p.images.length > 0 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/img/${p.code}/${p.images[0]}`} alt={p.name} className="aspect-square w-full object-cover" />
        ) : (
          <div className="flex aspect-square items-center justify-center text-xs text-brand-muted">
            상품 사진 준비중
          </div>
        )}
        {p.is_new && <NewBadge />}
      </div>
      <p className="mt-2 text-sm font-bold text-brand-charcoal">
        <span className="text-brand-coral">[{p.brand}]</span> {p.name}
        {p.is_new && <span className="ml-1 text-[10px] font-extrabold italic text-red-700">NEW</span>}
        {p.sold_out ? <span className="ml-1 text-xs text-brand-muted">(품절)</span> : null}
      </p>
      <p className="mt-0.5 text-xs text-brand-muted">{p.category} · {p.code}</p>
      <p className="mt-1 text-sm font-extrabold text-brand-charcoal">
        {approved ? formatWon(p.base_price) : formatWon(null)}
      </p>
    </Link>
  );

  // 브랜드를 눌러 들어오면 올린 날짜별로 묶어 「12월 27일 신상」 제목을 붙인다 (최신순일 때)
  const groupByDay = !!brandName && order === "latest";
  const thisYear = new Date().toLocaleDateString("sv", { timeZone: "Asia/Seoul" }).slice(0, 4);
  const groups: { day: string; label: string; items: P[] }[] = [];
  if (groupByDay) {
    for (const p of products) {
      let g = groups.find((x) => x.day === p.day);
      if (!g) {
        const [y, m, d] = p.day.split("-").map(Number);
        g = { day: p.day, label: `${String(y) === thisYear ? "" : `${y}년 `}${m}월 ${d}일 신상`, items: [] };
        groups.push(g);
      }
      g.items.push(p);
    }
    groups.sort((a, b) => (a.day < b.day ? 1 : -1)); // 최근 날짜가 위로
  }

  const title = brandName ? `${brandName} 상품` : keyword ? `"${keyword}" 검색 결과` : onlyNew ? "신상품" : "전체 상품";
  const sortTabs: [string, string][] = [["", "최신순"], ["name", "가나다순"], ["best", "인기"]];
  const activeSort = sort === "name" || sort === "best" ? sort : "";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-center text-2xl font-extrabold text-brand-charcoal">{title}</h1>
      <p className="mt-1 text-center text-sm text-brand-muted">
        {onlyNew ? `최근 ${NEW_DAYS}일 이내 등록된 상품입니다. ` : ""}
        {approved ? "사이즈별 최종 도매가는 상품 페이지에서 확인하세요." : "도매 가격은 승인된 회원에게만 표시됩니다."}
      </p>

      <form action="/products" className="mt-6 flex justify-center">
        <input name="q" defaultValue={keyword} placeholder="상품명 · 상품코드 · 브랜드 검색"
          className="w-full max-w-md rounded-full border border-brand-cream bg-white px-5 py-2.5 text-sm outline-none focus:border-brand-coral" />
      </form>

      <div className="mt-5 flex justify-center">
        <div className="inline-flex overflow-hidden rounded-md border border-brand-cream text-sm">
          {sortTabs.map(([v, label]) => (
            <Link key={label} href={href({ sort: v || undefined, category: cat })}
              className={`px-4 py-1.5 font-semibold ${activeSort === v ? "bg-brand-cream text-brand-charcoal" : "bg-white text-brand-muted"}`}>
              {label}
            </Link>
          ))}
          <Link href={onlyNew ? href({ sort: "", category: cat }) : href({ sort: "new" })}
            className={`border-l border-brand-cream px-4 py-1.5 font-semibold ${onlyNew ? "bg-red-700 text-white" : "bg-white text-brand-muted"}`}>
            신상만
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href={href({ category: "" })}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold ${!cat ? "bg-brand-charcoal text-white" : "border border-brand-cream bg-white text-brand-charcoal"}`}>
          전체 <span className="text-xs opacity-70">{total}</span>
        </Link>
        {categories.map((c) => (
          <Link key={c.name} href={href({ category: c.name })}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${cat === c.name ? "bg-brand-charcoal text-white" : "border border-brand-cream bg-white text-brand-charcoal"}`}>
            {c.name} <span className="text-xs opacity-70">{counts.get(c.name) ?? 0}</span>
          </Link>
        ))}
      </div>

      {groupByDay ? (
        groups.map((g) => (
          <section key={g.day} className="mt-8">
            <h2 className="text-center text-sm font-extrabold text-brand-charcoal">{g.label}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-5">{g.items.map(card)}</div>
          </section>
        ))
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-5">{products.map(card)}</div>
      )}

      {products.length === 0 && (
        <p className="mt-10 text-center text-sm text-brand-muted">해당하는 상품이 없습니다.</p>
      )}
    </main>
  );
}
