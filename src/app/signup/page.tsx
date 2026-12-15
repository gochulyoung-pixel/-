import AuthPanel from "@/components/auth-panel";

export default function SignupPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <div className="rounded-2xl border border-brand-cream bg-white p-6">
        <h1 className="text-xl font-extrabold text-brand-charcoal">소매 거래처 가입 신청</h1>
        <p className="mt-1 text-sm text-brand-muted">사업자 정보를 남겨주시면 확인 후 승인해 드립니다.</p>
        <div className="mt-4"><AuthPanel initialTab="signup" /></div>
      </div>
    </main>
  );
}
