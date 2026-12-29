import Link from "next/link";
import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { benefits, categories, formatWon, NEW_DAYS, orderSteps } from "@/lib/site";
import { SEASONS } from "@/lib/season";
import { KO_INDEX, compareBrands } from "@/lib/brand";
import NewBadge from "@/components/new-badge";
import AuthButton from "@/components/auth-button";
import GuidePills from "@/components/guide-pills";
import MembersOnly from "@/components/members-only";
import HeroCarousel from "@/components/hero-carousel";
import HomeScreenSlide from "@/components/home-screen-slide";

type P = {
  code: string; name: string; brand: string; category: string; base_price: number;
  images: string[]; sizes: [string, number][]; is_new: boolean; sold_out?: boolean;
};

export const instant = false;

export const metadata = { alternates: { canonical: "/" } };

function SectionTitle({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-extrabold text-brand-charcoal">{title}</h2>
      <p className="mt-1 text-sm text-brand-muted">{desc}</p>
    </div>
  );
}

function Card({ p, approved }: { p: P; approved: boolean }) {
  return (
    <Link href={`/products/${p.code}`} className="block">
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
        {p.is_new && <span className="ml-1 text-[10px] font-extrabold italic text-red-700">NEW</span>}
        {p.sold_out ? <span className="ml-1 text-xs text-brand-muted">(품절)</span> : null}
      </p>
      <p className="mt-0.5 text-xs text-brand-muted">{p.category} · {p.code}</p>
      <p className="mt-1 text-sm font-extrabold text-brand-charcoal">
        {approved ? formatWon(p.base_price) : formatWon(null)}
      </p>
    </Link>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; category?: string }>;
}) {
  await db();
  const { sort, category } = await searchParams;
  const cat = (category ?? "").trim();
  const order = sort === "name" ? "name" : sort === "best" ? "best" : "latest";
  const orderSql = order === "name" ? "p.name ASC" : order === "best" ? "qty DESC, p.id DESC" : "p.id DESC";

  const session = await getSession();
  const approved = !!session && session.status === "approved";

  // 브랜드 목록 (개수, 신상 여부)
  const brandRows = (
    await pool.query(
      `SELECT b.name, count(p.id)::int AS cnt,
              COALESCE(bool_or(p.created_at > now() - interval '7 days'), false) AS has_new
       FROM brands b LEFT JOIN products p ON p.brand = b.name AND p.visible
       GROUP BY b.name`
    )
  ).rows as { name: string; cnt: number; has_new: boolean }[];
  brandRows.sort((a, b) => compareBrands(a.name, b.name));

  // 신상품: 최근 NEW_DAYS일 이내. 하나도 없으면 최신 상품을 보여준다.
  const days = String(NEW_DAYS);
  const newCount = Number(
    (await pool.query("SELECT count(*)::int AS c FROM products WHERE visible AND created_at > now() - ($1 || ' days')::interval", [days])).rows[0].c
  );
  const onlyNew = newCount > 0;
  const base = `p.visible AND ($1::boolean = false OR p.created_at > now() - ($2 || ' days')::interval)`;

  const countRows = (
    await pool.query(`SELECT p.category, count(*)::int AS c FROM products p WHERE ${base} GROUP BY p.category`, [onlyNew, days])
  ).rows as { category: string; c: number }[];
  const counts = new Map(countRows.map((r) => [r.category, r.c]));
  const total = countRows.reduce((s, r) => s + r.c, 0);

  const news = (
    await pool.query(
      `SELECT p.code, p.name, p.brand, p.category, p.base_price, p.sizes, p.images, p.sold_out,
              (p.created_at > now() - ($2 || ' days')::interval) AS is_new,
              COALESCE((SELECT SUM(oi.qty) FROM order_items oi WHERE oi.code = p.code), 0)::int AS qty
       FROM products p
       WHERE ${base} AND ($3 = '' OR p.category = $3)
       ORDER BY ${orderSql} LIMIT 20`,
      [onlyNew, days, cat]
    )
  ).rows as unknown as P[];

  const bestRows = (
    await pool.query(
      `SELECT p.code, p.name, p.brand, p.category, p.base_price, p.sizes, p.images, p.sold_out,
              (p.created_at > now() - interval '7 days') AS is_new, COALESCE(SUM(oi.qty),0)::int AS qty
       FROM products p LEFT JOIN order_items oi ON oi.code = p.code
       WHERE p.visible GROUP BY p.id ORDER BY qty DESC, p.id ASC LIMIT 5`
    )
  ).rows as unknown as P[];

  // 공지사항 글은 승인된 회원에게만 읽어 온다 (필독사항은 누구나 볼 수 있다)
  const notices = approved
    ? (await pool.query<{ title: string; created_at: string }>("SELECT title, created_at FROM notices ORDER BY id DESC LIMIT 4")).rows
    : [];
  const seasonCounts = new Map(
    (
      await pool.query("SELECT season, count(*)::int AS c FROM products WHERE visible AND season <> '' GROUP BY season")
    ).rows.map((r: { season: string; c: number }) => [r.season, r.c])
  );

  const guides = (
    await pool.query("SELECT id, title FROM guides ORDER BY sort, id")
  ).rows as { id: number; title: string }[];

  function href(next: { sort?: string; category?: string }) {
    const sp = new URLSearchParams();
    const s = next.sort ?? sort;
    const c = next.category ?? cat;
    if (s) sp.set("sort", s);
    if (c) sp.set("category", c);
    const qs = sp.toString();
    return "/" + (qs ? `?${qs}` : "");
  }

  const idxLink = "px-2 py-1 text-sm font-semibold text-brand-charcoal hover:text-brand-coral";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-10">
      {/* 브랜드 목록 (전체 · A-Z · ㄱㄴㄷ · 신규) */}
      <nav className="flex flex-wrap items-center justify-center gap-x-1 border-b border-brand-cream py-2">
        <Link href="/brands" className={idxLink}>전체</Link>
        <Link href="/brands?idx=az" className={idxLink}>A-Z</Link>
        {KO_INDEX.map((k) => (
          <Link key={k} href={`/brands?idx=${encodeURIComponent(k)}`} className={idxLink}>{k}</Link>
        ))}
        <Link href="/brands?idx=new" className={`${idxLink} !text-red-700`}>신규</Link>
      </nav>

      {/* 메인 배너 */}
      <HeroCarousel slides={[
      <div key="main" className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-brand-cream to-brand-ivory px-5 pb-14 pt-10 text-center md:pt-12">
        <span className="inline-block rounded-full border border-brand-coral/30 bg-white px-4 py-1 text-xs font-bold text-brand-coral">
          꼬마깜뽀 중도매 도매몰
        </span>
        <h1 className="mt-5 text-[1.7rem] font-extrabold tracking-tight text-brand-charcoal md:text-[2rem]">
          꼬마깜뽀 아동복 중도매 도매몰입니다
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-[2.3rem] text-brand-charcoal md:text-[17px]">
          주문은{" "}
          <mark className="rounded-lg bg-brand-coral/15 px-2.5 py-1 font-bold text-brand-coral">일밤부터 목밤까지</mark>{" "}
          이며{" "}
          <mark className="rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-800">저녁 9:30</mark>
          까지 주문주시면 당일 주문 들어갑니다.
        </p>
        <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl border border-brand-cream bg-white/90 px-5 py-3 text-[13px] text-brand-charcoal shadow-sm">
          <span>가입 후</span>
          <span className="rounded-md bg-yellow-100 px-2 py-0.5 text-[11px] font-bold text-yellow-800">카카오톡</span>
          <b className="text-[15px] text-brand-coral">gogo5465</b>
          <span>으로 카톡 주시면 순차답변 드리겠습니다:)</span>
        </div>
        {!session && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <AuthButton tab="signup" className="rounded-full bg-brand-coral px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">도매 회원가입</AuthButton>
            <AuthButton tab="login" className="rounded-full border border-brand-coral bg-white px-6 py-2.5 text-sm font-bold text-brand-coral hover:bg-brand-coral/10">로그인</AuthButton>
          </div>
        )}
      </div>,
      <HomeScreenSlide key="home-screen" />,
      ]} seconds={8} />

      {/* 필독사항 배너 */}
      <section className="mt-6 text-center">
        <Link href="/guide" className="inline-block rounded-full bg-neutral-100 px-6 py-2.5 text-sm text-brand-charcoal hover:bg-neutral-200">
          꼬마깜뽀 이용 <b className="text-red-600">★필독사항★</b>
        </Link>
        {guides.length > 0 && <GuidePills guides={guides} />}
      </section>

      {/* 브랜드 */}
      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-extrabold text-brand-charcoal">브랜드</h2>
          <Link href="/brands" className="text-sm font-semibold text-brand-coral">브랜드 전체 보기</Link>
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {brandRows.slice(0, 60).map((b) => (
            <li key={b.name}>
              <Link href={`/products?b=${encodeURIComponent(b.name)}`} className="text-brand-charcoal hover:text-brand-coral">
                {b.name}
                {b.cnt > 0 && <span className="ml-0.5 text-xs text-brand-muted">({b.cnt})</span>}
                {b.has_new && <span className="ml-1 text-[10px] font-extrabold italic text-red-700">NEW</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 신상품 */}
      <section className="mt-10">
        <h2 className="text-center text-xl font-extrabold text-brand-charcoal">신상품</h2>
        <p className="mt-1 text-center text-sm text-brand-muted">
          {onlyNew ? `최근 ${NEW_DAYS}일 이내 등록된 상품입니다.` : `최근 ${NEW_DAYS}일 이내 신상품이 없어 최신 상품을 보여드립니다.`}
        </p>

        <div className="mt-4 flex justify-center">
          <div className="inline-flex overflow-hidden rounded-md border border-brand-cream text-sm">
            {([["", "최신순"], ["name", "가나다순"], ["best", "인기"]] as [string, string][]).map(([v, label]) => (
              <Link key={label} href={href({ sort: v, category: cat })}
                className={`px-4 py-1.5 font-semibold ${(order === "latest" ? "" : order) === v ? "bg-brand-cream text-brand-charcoal" : "bg-white text-brand-muted"}`}>
                {label}
              </Link>
            ))}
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

        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          {news.map((p) => <Card key={p.code} p={p} approved={approved} />)}
        </div>
        {news.length === 0 && <p className="mt-8 text-center text-sm text-brand-muted">해당하는 상품이 없습니다.</p>}
        <div className="mt-6 text-center">
          <Link href="/products?sort=new" className="rounded-full border border-brand-coral px-6 py-2.5 text-sm font-bold text-brand-coral hover:bg-brand-coral/10">
            신상품 전체 보기
          </Link>
        </div>
      </section>

      {/* 인기상품 */}
      <section className="mt-14">
        <SectionTitle title="인기상품" desc="주문량 기준 베스트 상품입니다." />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {bestRows.map((p) => <Card key={p.code} p={p} approved={approved} />)}
        </div>
      </section>

      {/* 시즌 기획전 */}
      <section className="mt-12">
        <SectionTitle title="시즌 기획전" desc="시즌별 기획 상품 모음입니다." />
        <div className="flex flex-wrap gap-2">
          {SEASONS.map((s) => (
            <Link key={s} href={`/season?s=${encodeURIComponent(s)}`} className="rounded-full border border-brand-cream bg-white px-4 py-2 text-sm font-semibold text-brand-charcoal hover:border-brand-coral">
              {s} 기획전 <span className="text-xs text-brand-muted">{seasonCounts.get(s) ?? 0}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 도매 회원 혜택 */}
      <section className="mt-12 rounded-3xl bg-brand-cream px-6 py-10">
        <SectionTitle title="도매 회원 혜택" desc="꼬마깜뽀와 거래하면 좋은 점입니다." />
        <ul className="grid grid-cols-2 gap-3 text-sm font-semibold text-brand-charcoal md:grid-cols-3">
          {benefits.map((b) => <li key={b} className="rounded-xl bg-white px-4 py-3">{b}</li>)}
        </ul>
      </section>

      {/* 주문 방법 */}
      <section className="mt-12">
        <SectionTitle title="주문 방법" desc="네 단계면 도매 거래가 시작됩니다." />
        <ol className="grid gap-3 md:grid-cols-4">
          {orderSteps.map((s, i) => (
            <li key={s} className="rounded-2xl border border-brand-cream bg-white p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-coral text-sm font-bold text-white">{i + 1}</span>
              <p className="mt-3 text-sm font-semibold text-brand-charcoal">{s}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 공지사항 + 고객센터 */}
      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <SectionTitle title="공지사항" desc="입고 · 배송 · 휴무 소식입니다." />
          {approved ? (
            <ul className="divide-y divide-brand-cream rounded-2xl border border-brand-cream bg-white">
              {notices.map((n) => (
                <li key={n.title} className="flex items-center justify-between px-5 py-3 text-sm">
                  <Link href="/notice" className="font-semibold text-brand-charcoal hover:text-brand-coral">{n.title}</Link>
                  <span className="text-xs text-brand-muted">{String(n.created_at).slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <MembersOnly status={session?.status ?? null} what="공지사항" compact />
          )}
        </div>
        <div>
          <SectionTitle title="고객센터" desc="상담톡으로 바로 문의하세요." />
          <div className="rounded-2xl border border-brand-cream bg-white p-6 text-sm text-brand-charcoal">
            <p className="font-semibold">💬 꼬마깜뽀 상담톡</p>
            <p className="mt-2 text-brand-muted">회원가입 · 상품/가격 · 재고 · 주문/배송 문의를 실시간으로 답변드립니다.</p>
            <Link href="/customer" className="mt-4 inline-block rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">상담 시작하기</Link>
          </div>
        </div>
      </section>

      {/* 꼬마깜뽀 소개 (검색에서 사이트를 이해하는 데 쓰이는 설명 글) */}
      <section className="mt-12 rounded-2xl border border-brand-cream bg-white p-6 text-sm leading-7 text-brand-charcoal">
        <h2 className="text-lg font-extrabold">꼬마깜뽀 — 아동복 도매 · 애기옷 도매 · 유아복 도매 플랫폼</h2>
        <p className="mt-3 text-brand-muted">
          꼬마깜뽀는 아동복 매장 사장님을 위한 도매몰입니다. 남아·여아 아동복부터 베이비 의류, 애기옷, 유아복, 한복, 아우터, 상의, 하의, 원피스, 세트, 액세서리까지
          인기 브랜드의 신상품을 매일 올립니다. 사업자 회원으로 가입하고 승인받으면 사이즈별 도매가를 확인하고 바로 주문할 수 있습니다.
        </p>
        <p className="mt-3 text-brand-muted">
          봄·여름·가을·겨울 시즌별 기획전과 브랜드별 신상품을 한눈에 보고, 상품 사진을 내려받아 바로 판매에 쓰세요.
          아동복 도매 사입, 애기옷 도매 소싱이 필요하다면 꼬마깜뽀에서 시작해 보세요.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          {[
            ["아동복 도매 신상품", "/products?sort=new"], ["인기 아동복", "/products?sort=best"],
            ["브랜드별 아동복 도매", "/brands"], ["시즌 기획전", "/season"], ["이용 안내", "/guide"],
          ].map(([label, href]) => (
            <li key={href}><Link href={href} className="rounded-full border border-brand-cream px-3 py-1.5 hover:bg-brand-cream">{label}</Link></li>
          ))}
        </ul>
      </section>
    </main>
  );
}
