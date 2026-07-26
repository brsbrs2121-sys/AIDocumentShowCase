import { ChatWorkspace } from "@/components/chat/chat-workspace";

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ documents?: string }> }): Promise<React.ReactElement> {
  const { documents } = await searchParams;
  const documentIds = [...new Set((documents ?? "").split(",").map((value) => value.trim()).filter(Boolean))].slice(0, 20);
  return <ChatWorkspace documentIds={documentIds} />;
}
