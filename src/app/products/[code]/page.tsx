import Link from "next/link";
import { notFound } from "next/navigation";
import { pool, db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatWon } from "@/lib/site";
import AddToCart from "@/components/add-to-cart";
import { splitColors } from "@/lib/colors";
import { optSold } from "@/lib/soldout";

type P = {
  code: string; name: string; brand: string; category: string; base_price: number;
  sizes: [string, number][]; images: string[]; sold_out: boolean; stock: number; color: string;
  sold_out_sizes: string[]; sold_out_colors: string[]; sold_out_options: string[];
};

export const instant = false;

// 상품마다 검색에 보일 제목·설명·대표 사진을 만든다 (가격은 넣지 않는다)
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await db();
  const r = await pool.query<{ name: string; brand: string; category: string; images: string[] }>(
    "SELECT name, brand, category, images FROM products WHERE code = $1 AND visible", [code]
  );
  const p = r.rows[0];
  if (!p) return { title: "상품을 찾을 수 없습니다", robots: { index: false } };
  const title = `[${p.brand}] ${p.name} 아동복 도매`;
  const description = `${p.brand} ${p.name} — ${p.category} 아동복·유아복 도매 상품. 꼬마깜뽀에서 사업자 전용 도매가로 주문하세요.`;
  const img = p.images?.[0] ? [{ url: `/api/img/${code}/${p.images[0]}`, alt: p.name }] : undefined;
  return {
    title, description,
    alternates: { canonical: `/products/${code}` },
    openGraph: { type: "website", title, description, url: `/products/${code}`, images: img },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await db();
  const { code } = await params;
  const session = await getSession();
  const approved = !!session && session.status === "approved";

  const res = await pool.query<P>(
    "SELECT code, name, brand, category, base_price, sizes, images, sold_out, stock, color, sold_out_sizes, sold_out_colors, sold_out_options FROM products WHERE code = $1 AND visible",
    [code]
  );
  const p = res.rows[0];
  if (!p) notFound();
  const colors = splitColors(p.color);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          {p.images && p.images.length > 0 ? (
            p.images.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={`/api/img/${p.code}/${f}`} alt={`[${p.brand}] ${p.name} 아동복 도매`} className="w-full rounded-2xl border border-brand-cream object-cover" />
            ))
          ) : (
            <div className="flex h-72 items-center justify-center rounded-2xl bg-brand-cream/70 text-sm text-brand-muted">
              상품 사진 (ZIP 업로드 후 자동 등록)
            </div>
          )}
          {approved && (
            <a href={`/api/download?codes=${p.code}`}
              className="inline-block rounded-full border border-brand-coral px-4 py-2 text-xs font-bold text-brand-coral hover:bg-brand-coral/10">
              이 상품 이미지 ZIP 받기
            </a>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold text-brand-coral">{p.brand} · {p.category}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-brand-charcoal">{p.name}</h1>
          <p className="mt-1 text-sm text-brand-muted">
            상품코드 {p.code} · 재고 {p.sold_out ? "품절" : `${p.stock}개`}
          </p>
          {colors.length > 0 && (
            <p className="mt-1 text-sm text-brand-charcoal">
              색상:{" "}
              {colors.map((c, i) => (
                <span key={c}>
                  {i > 0 && " / "}
                  {p.sizes.every(([s]) => optSold(p, c, s)) ? <s className="text-brand-muted">{c}(품절)</s> : <b>{c}</b>}
                </span>
              ))}
            </p>
          )}
          <p className="mt-4 text-lg font-extrabold text-brand-charcoal">
            기본 도매가 {approved ? formatWon(p.base_price) : formatWon(null)}
          </p>

          <table className="mt-4 w-full overflow-hidden rounded-2xl border border-brand-cream text-sm">
            <thead className="bg-brand-cream/60 text-left text-xs text-brand-muted">
              <tr><th className="px-4 py-2">사이즈</th><th className="px-4 py-2">추가금액</th><th className="px-4 py-2">최종 도매가</th></tr>
            </thead>
            <tbody className="divide-y divide-brand-cream bg-white">
              {p.sizes.map(([size, extra]) => (
                <tr key={size}>
                  <td className="px-4 py-2 font-semibold">
                    {size}
                    {(colors.length ? colors : [""]).every((c) => optSold(p, c, size)) && <span className="ml-2 text-xs font-bold text-brand-coral">품절</span>}
                  </td>
                  <td className="px-4 py-2">{approved ? `+${extra.toLocaleString("ko-KR")}원` : "승인 회원 전용"}</td>
                  <td className="px-4 py-2 font-bold">{approved ? formatWon(p.base_price + extra) : formatWon(null)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6">
            <AddToCart code={p.code} name={p.name} basePrice={p.base_price} sizes={p.sizes}
              colors={colors} soldOutSizes={p.sold_out_sizes} soldOutColors={p.sold_out_colors} soldOutOptions={p.sold_out_options}
              approved={approved} soldOut={p.sold_out} />
          </div>

          <Link href={`/customer?product=${encodeURIComponent(`${p.name} (${p.code})`)}`}
            className="mt-4 inline-block rounded-full bg-brand-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-coral/90">
            💬 이 상품 상담하기
          </Link>
        </div>
      </div>
    </main>
  );
}
