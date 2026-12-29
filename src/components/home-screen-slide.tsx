import NotifyButton from "./notify-button";

// 두 번째 배너: 홈 화면에 추가하고 신상 알림 받기 (그림은 모두 화면 안에서 그린다)
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-44 w-[6.6rem] shrink-0 rounded-[1.4rem] border-[3px] border-[#1e2a4a] bg-white p-1.5 shadow-md md:h-52 md:w-32">
      <div className="h-full overflow-hidden rounded-[1rem] bg-[#e9edf5]">{children}</div>
    </div>
  );
}

function Step({ n, label }: { n: number; label: string }) {
  return (
    <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-extrabold text-brand-charcoal md:text-sm">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] text-white">{n}</span>
      {label}
    </p>
  );
}

export default function HomeScreenSlide() {
  return (
    <div className="flex h-full min-h-[19rem] flex-col justify-center gap-5 bg-gradient-to-r from-orange-50 via-orange-50 to-orange-200/70 px-5 pb-12 pt-9 md:flex-row md:items-center md:justify-between md:px-10">
      <div className="text-center md:text-left">
        <span className="inline-block rounded-full border border-brand-coral/30 bg-white px-4 py-1 text-xs font-bold text-brand-coral">
          📱 꼬마깜뽀를 앱처럼 쓰세요
        </span>
        <h2 className="mt-4 text-[1.7rem] font-extrabold leading-tight tracking-tight text-brand-charcoal md:text-[2.2rem]">
          홈 화면에 추가하고
          <br />
          <span className="text-indigo-600">신상 알림</span> 받으세요
        </h2>
        <p className="mt-3 text-sm font-semibold text-brand-charcoal">신상 올라오면 바로 알려드려요</p>
        <p className="mt-2 text-xs font-bold text-indigo-600">안드로이드: 오른쪽 위 ⋮ 메뉴 → 홈 화면에 추가</p>
        <div className="mt-4"><NotifyButton /></div>
      </div>

      <div className="flex items-start justify-center gap-2 md:gap-3">
        <div>
          <Phone>
            <div className="mx-1.5 mt-3 rounded-full bg-white px-2 py-1 text-center text-[8px] font-bold text-brand-charcoal md:text-[9px]">ggomacambo.com</div>
            <div className="mx-2 mt-3 grid grid-cols-2 gap-1.5">
              {["bg-indigo-100", "bg-pink-100", "bg-amber-100", "bg-emerald-100"].map((c) => (
                <div key={c} className={`h-8 rounded-md md:h-10 ${c}`} />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-around px-2 text-[10px] text-brand-muted">
              <span>‹</span><span>›</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-indigo-600 text-[11px] text-indigo-600">⇪</span>
              <span>▭</span>
            </div>
          </Phone>
          <Step n={1} label="공유 버튼" />
        </div>
        <span className="mt-20 hidden text-brand-charcoal md:block">›</span>
        <div>
          <Phone>
            <div className="mt-9 rounded-t-xl bg-white px-2 py-2 text-[8px] leading-6 text-brand-charcoal md:text-[9px]">
              <p>⧉ 링크 복사</p>
              <p>☆ 즐겨찾기 추가</p>
              <p className="rounded-md border-2 border-indigo-600 bg-indigo-50 px-1 font-extrabold text-indigo-700">＋ 홈 화면에 추가</p>
              <p>▤ 읽기 목록</p>
            </div>
          </Phone>
          <Step n={2} label="홈 화면에 추가" />
        </div>
        <span className="mt-20 hidden text-brand-charcoal md:block">›</span>
        <div>
          <Phone>
            <div className="m-1.5 rounded-lg bg-white p-1.5 text-[8px] leading-tight text-brand-charcoal md:text-[9px]">
              <b>꼬마깜뽀 · 지금</b>
              <p className="font-extrabold">신상이 올라왔어요!</p>
            </div>
            <div className="mt-3 flex flex-col items-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-coral text-base font-extrabold text-white shadow md:h-11 md:w-11">꼬</div>
              <span className="mt-1 text-[9px] font-bold">꼬마깜뽀</span>
            </div>
          </Phone>
          <Step n={3} label="알림 허용" />
        </div>
      </div>
    </div>
  );
}
