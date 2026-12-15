import AuthButton from "./auth-button";

// 승인된 회원이 아닐 때 글 대신 보여 주는 안내. status: null = 로그인 안 함
export default function MembersOnly({
  status, what, compact = false,
}: {
  status: string | null; what: string; compact?: boolean;
}) {
  const message =
    status === null
      ? "로그인 후 볼 수 있습니다. 아직 회원이 아니시면 가입 신청을 해 주세요."
      : status === "pending"
        ? "가입 신청이 승인 대기 중입니다. 승인되면 볼 수 있습니다. 카카오톡 gogo5465로 카톡 주시면 순차답변 드리겠습니다:)"
        : "이용이 제한된 계정입니다. 카카오톡 gogo5465로 문의해 주세요.";

  return (
    <div className={`mx-auto rounded-2xl border border-brand-cream bg-white text-center ${compact ? "p-5" : "mt-10 max-w-md p-8"}`}>
      <p className={compact ? "text-xl" : "text-3xl"} aria-hidden>🔒</p>
      <h2 className={`mt-2 font-extrabold text-brand-charcoal ${compact ? "text-sm" : "text-lg"}`}>
        {what} 글은 승인된 회원만 볼 수 있습니다
      </h2>
      <p className="mt-2 text-sm text-brand-muted">{message}</p>
      {status === null && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <AuthButton tab="login" className="rounded-full bg-brand-charcoal px-5 py-2 text-sm font-bold text-white">로그인</AuthButton>
          <AuthButton tab="signup" className="rounded-full border border-brand-coral px-5 py-2 text-sm font-bold text-brand-coral">가입 신청</AuthButton>
        </div>
      )}
    </div>
  );
}
