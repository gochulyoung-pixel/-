// 필독사항 글을 보기 좋게 바꿔 보여 준다. (HTML 은 쓸 수 없고, 아래 간단한 표시만 지원)
//   # 글   -> 굵은 소제목
//   !! 글  -> 빨간 굵은 밑줄 강조
//   빈 줄  -> 문단 나누기
export default function GuideBody({ text }: { text: string }) {
  const blocks = String(text ?? "").replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className="space-y-5 text-[15px] leading-7 text-neutral-700">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim() !== "");
        if (!lines.length) return null;
        return (
          <p key={bi}>
            {lines.map((raw, li) => {
              const line = raw.trim();
              if (line.startsWith("!!")) {
                return (
                  <span key={li} className="block text-[17px] font-extrabold text-red-600 underline underline-offset-4">
                    {line.replace(/^!!\s*/, "")}
                  </span>
                );
              }
              if (line.startsWith("#")) {
                return (
                  <span key={li} className="block text-lg font-extrabold text-brand-charcoal">
                    {line.replace(/^#+\s*/, "")}
                  </span>
                );
              }
              return <span key={li} className="block">{line}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}
