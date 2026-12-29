"use client";

import { useEffect, useState, type ReactNode } from "react";

// 메인 배너: 5초마다 다음 장으로 자동으로 넘어가고, 아래 점을 눌러 직접 고를 수도 있다.
export default function HeroCarousel({ slides, seconds = 5 }: { slides: ReactNode[]; seconds?: number }) {
  const [i, setI] = useState(0);
  const [tick, setTick] = useState(0); // 점을 누르면 5초를 처음부터 다시 센다

  useEffect(() => {
    if (slides.length < 2) return;
    // 휴대폰의 「애니메이션 줄이기」 설정이 켜져 있어도 5초 뒤에는 넘어간다 (부드러운 전환만 뺀다)
    const t = setTimeout(() => setI((n) => (n + 1) % slides.length), seconds * 1000);
    return () => clearTimeout(t);
  }, [i, tick, slides.length, seconds]);

  // 손가락으로 좌우로 밀어서 넘기기
  const [startX, setStartX] = useState<number | null>(null);
  function go(next: number) { setI((next + slides.length) % slides.length); setTick((t) => t + 1); }

  return (
    <section className="relative mt-5 overflow-hidden rounded-2xl" aria-roledescription="carousel"
      onTouchStart={(e) => setStartX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        setStartX(null);
        if (Math.abs(dx) > 50) go(dx < 0 ? i + 1 : i - 1);
      }}>
      {/* 모든 장을 같은 자리에 겹쳐 두고 한 장만 보이게 한다 (높이가 흔들리지 않는다) */}
      <div className="grid">
        {slides.map((s, n) => (
          <div key={n}
            className={`col-start-1 row-start-1 transition-opacity duration-700 motion-reduce:transition-none ${n === i ? "opacity-100" : "pointer-events-none opacity-0"}`}
            aria-hidden={n !== i}>
            {s}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {slides.map((_, n) => (
            <button key={n} type="button" aria-label={`${n + 1}번째 배너 보기`}
              onClick={() => { setI(n); setTick((t) => t + 1); }}
              className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-brand-charcoal" : "w-2 bg-brand-charcoal/30"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
