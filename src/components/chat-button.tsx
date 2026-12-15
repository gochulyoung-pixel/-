import Link from "next/link";

export default function ChatButton() {
  return (
    <Link
      href="/customer"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-brand-coral px-5 py-3 text-sm font-bold text-white shadow-lg shadow-brand-coral/30 hover:bg-brand-coral/90"
    >
      💬 꼬마깜뽀 상담톡
    </Link>
  );
}
