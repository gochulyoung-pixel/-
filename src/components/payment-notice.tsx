// 입금 안내 문구. 장바구니 · 주문 완료 · 마이페이지에서 같이 쓴다.
export default function PaymentNotice({ compact = false }: { compact?: boolean }) {
  return (
    <section
      aria-label="입금 안내"
      className={`rounded-2xl border border-brand-coral/40 bg-brand-ivory text-sm text-brand-charcoal ${compact ? "p-4" : "p-5"}`}
    >
      <p className="font-extrabold text-brand-coral">입금 안내</p>

      <p className="mt-3">
        <span className="font-bold">입금계좌 :</span> 농협 <b className="select-all">301-2600-5465-31</b> 고철영(꼬마깜뽀)
      </p>
      <p className="mt-1 font-bold">
        꼭! 상호명으로 입금 부탁드립니다!! <span className="font-normal">입금 확인 후 주문 들어가요^^</span>
      </p>

      <div className="mt-4 border-t border-brand-cream pt-3">
        <p>*택배비 기본 4,000원 / 제주,도서산간지역 +3,000원</p>
        <p className="mt-0.5 text-brand-muted">- 택배 부피에 따라 추가금이 발생 될 수 있습니다.</p>
      </div>

      <p className="mt-4 border-t border-brand-cream pt-3">
        부가세 신청 희망 시 : 매월 말(25일 이후) 카톡<b>gogo5465</b>로 요청해주세요^^
      </p>
    </section>
  );
}
