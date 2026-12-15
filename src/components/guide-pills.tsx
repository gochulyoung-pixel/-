import Link from "next/link";

// 항목마다 돌아가며 쓰는 연한 색 (분홍, 살구, 노랑, 초록, 하늘)
const STYLES = [
  "bg-pink-100 text-pink-600",
  "bg-orange-100 text-orange-500",
  "bg-yellow-100 text-yellow-600",
  "bg-green-100 text-green-600",
  "bg-sky-100 text-sky-700",
];

export type GuideLink = { id: number; title: string };

export default function GuidePills({
  guides, activeId, vertical = false,
}: {
  guides: GuideLink[]; activeId?: number; vertical?: boolean;
}) {
  return (
    <nav aria-label="필독사항 목차"
      className={vertical ? "flex flex-wrap gap-3 md:w-44 md:shrink-0 md:flex-col" : "mt-4 flex flex-wrap justify-center gap-2"}>
      {guides.map((g, i) => (
        <Link key={g.id} href={`/guide?s=${g.id}`}
          className={`rounded-3xl text-center text-sm font-bold ${vertical ? "px-5 py-4 md:py-5 md:text-base" : "px-5 py-2.5"} ${STYLES[i % STYLES.length]} ${activeId === g.id ? "ring-2 ring-current" : "hover:opacity-80"}`}>
          {g.title}
        </Link>
      ))}
    </nav>
  );
}
