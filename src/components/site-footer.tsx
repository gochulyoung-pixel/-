import Link from "next/link";
import VisitorCount from "./visitor-count";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-brand-cream bg-brand-ivory">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-brand-charcoal md:grid-cols-3">
        <div>
          <p className="text-base font-extrabold">꼬마깜뽀</p>
          <p className="mt-2 text-brand-muted">
            아동복 사장님을 위한 쉽고 편리한 도매 플랫폼
          </p>
          <p className="mt-3 text-brand-muted">
            사업자등록번호 : 389-12-02485 / 대표자 : 고철영
          </p>
          <p className="mt-1 text-brand-muted">
            사업장 주소 : 서울특별시 중구 퇴계로 61, 3층 키즈빌리지 312호 꼬마깜뽀
          </p>
        </div>
        <div>
          <p className="font-bold">고객센터</p>
          <p className="mt-2 text-brand-muted">전화 : 010-8282-5465</p>
          <p className="text-brand-muted">카카오톡 : gogo5465</p>
          <p className="mt-2 text-xs text-brand-muted">
            *전화나 문자는 소통이 조금 느릴 수 있으니, 되도록 카톡으로 문의 부탁드립니다.
          </p>
          <Link href="/customer" className="mt-3 inline-block font-semibold text-brand-coral">
            실시간 상담톡 열기
          </Link>
        </div>
        <div>
          <p className="font-bold">안내</p>
          <ul className="mt-2 space-y-1 text-brand-muted">
            <li>이용약관</li>
            <li>개인정보처리방침</li>
            <li>교환 및 반품 안내</li>
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8">
        <VisitorCount />
      </div>
    </footer>
  );
}
