import ChatPanel from "@/components/chat-panel";

export default async function CustomerPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const { product } = await searchParams;
  return <ChatPanel product={product ?? ""} />;
}
