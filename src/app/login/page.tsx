import AuthPanel from "@/components/auth-panel";

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <div className="rounded-2xl border border-brand-cream bg-white p-6">
        <h1 className="text-xl font-extrabold text-brand-charcoal">소매 거래처 로그인</h1>
        <div className="mt-4"><AuthPanel initialTab="login" /></div>
      </div>
    </main>
  );
}
