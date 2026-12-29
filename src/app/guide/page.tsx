import { pool, db } from "@/lib/db";
import GuideBody from "@/components/guide-body";
import GuidePills from "@/components/guide-pills";

export const instant = false;

export const metadata = {
  title: "필독사항 · 아동복 도매 이용 안내",
  description: "꼬마깜뽀 아동복 도매 이용 안내: 회원가입, 주문, 배송, 교환·반품, 상품 사이즈 문의를 확인하세요.",
  alternates: { canonical: "/guide" },
};

export default async function GuidePage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string }>;
}) {
  await db();
  const { s } = await searchParams;
  const guides = (await pool.query("SELECT id, title, body FROM guides ORDER BY sort, id")).rows as {
    id: number; title: string; body: string;
  }[];
  const active = guides.find((g) => String(g.id) === s) ?? guides[0];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <div className="text-center">
        <span className="inline-block rounded-full bg-neutral-100 px-6 py-2.5 text-sm text-brand-charcoal">
          꼬마깜뽀 이용 <b className="text-red-600">★필독사항★</b>
        </span>
      </div>

      {guides.length === 0 ? (
        <p className="mt-10 text-center text-sm text-brand-muted">등록된 안내가 없습니다.</p>
      ) : (
        <div className="mt-10 flex flex-col gap-8 md:flex-row">
          <GuidePills guides={guides} activeId={active?.id} vertical />
          <article className="min-w-0 flex-1">
            <h1 className="text-base font-extrabold text-emerald-700">{active?.title}</h1>
            <div className="mt-4">
              <GuideBody text={active?.body ?? ""} />
            </div>
          </article>
        </div>
      )}
    </main>
  );
}
