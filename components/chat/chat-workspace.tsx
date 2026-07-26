"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { firebaseClient } from "@/lib/firebase/client";
import { authenticatedFetch } from "@/lib/api/authenticated-fetch";
import { Button } from "@/components/ui/button";
import type { ApiResponse } from "@/types/api";
import type { CitationSource, DocumentRecord } from "@/types/domain";

interface DisplayMessage { id: string; role: "user" | "assistant"; content: string; sources: CitationSource[]; unsupported?: boolean }
type StreamEvent = { type: string; content?: string; conversationId?: string; status?: string; sources?: CitationSource[]; message?: string };
const suggestions = ["What is the main conclusion?", "Summarize the key recommendations.", "What risks or limitations are mentioned?"];

function isStreamEvent(value: unknown): value is StreamEvent { return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string"; }

export function ChatWorkspace({ documentIds }: { documentIds: string[] }): React.ReactElement {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [status, setStatus] = useState<"idle" | "retrieving" | "answering">("idle");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const selectedKey = documentIds.join("|");

  useEffect(() => onAuthStateChanged(firebaseClient.auth(), (activeUser) => {
    if (!activeUser) { router.replace("/login"); return; }
    setUser(activeUser);
    void authenticatedFetch<DocumentRecord[]>(activeUser, "/api/documents").then((items) => setDocuments(items.filter((item) => documentIds.includes(item.id)))).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Documents could not be loaded."));
  }), [documentIds, router, selectedKey]);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, status]);

  const selectedNames = useMemo(() => documents.map((document) => document.originalFileName), [documents]);

  async function ask(value: string): Promise<void> {
    const trimmed = value.trim();
    if (!user || !trimmed || status !== "idle" || documentIds.length === 0) return;
    const assistantId = crypto.randomUUID();
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", content: trimmed, sources: [] }, { id: assistantId, role: "assistant", content: "", sources: [] }]);
    setQuestion(""); setError(null); setStatus("retrieving");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/chat", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ question: trimmed, documentIds, conversationId }) });
      if (!response.ok) {
        const result = await response.json() as ApiResponse<never>;
        throw new Error(result.success ? "Chat failed." : result.error.message);
      }
      if (!response.body) throw new Error("The answer stream was empty.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value: chunk } = await reader.read();
        buffer += decoder.decode(chunk, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : (lines.pop() ?? "");
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as unknown;
          if (!isStreamEvent(event)) continue;
          if (event.type === "meta" && event.conversationId) setConversationId(event.conversationId);
          if (event.type === "status" && (event.status === "retrieving" || event.status === "answering")) setStatus(event.status);
          if (event.type === "delta" && event.content) setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + event.content } : message));
          if (event.type === "replace" && event.content) setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: event.content ?? "" } : message));
          if (event.type === "sources" && event.sources) setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, sources: event.sources ?? [] } : message));
          if (event.type === "unsupported") setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, unsupported: true } : message));
          if (event.type === "error") throw new Error(event.message ?? "The answer could not be generated.");
          if (event.type === "done") setStatus("idle");
        }
        if (done) break;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The question could not be answered.");
      setMessages((current) => current.filter((message) => message.id !== assistantId || message.content.length > 0));
    } finally { setStatus("idle"); }
  }

  function submit(event: FormEvent<HTMLFormElement>): void { event.preventDefault(); void ask(question); }
  function newConversation(): void { setMessages([]); setConversationId(undefined); setError(null); }
  async function deleteCurrentConversation(): Promise<void> {
    if (!user || !conversationId || !window.confirm("Delete this conversation and all of its messages?")) return;
    try { await authenticatedFetch<{ deleted: true }>(user, `/api/conversations/${conversationId}`, { method: "DELETE" }); newConversation(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The conversation could not be deleted."); }
  }

  if (documentIds.length === 0) return <main className="grid min-h-screen place-items-center px-6 text-center"><div><FileText className="mx-auto size-9 text-slate-500" /><h1 className="mt-4 text-3xl font-semibold">Select documents first</h1><p className="mt-3 text-slate-400">Choose one or more ready PDFs from the dashboard.</p><Button asChild className="mt-6"><Link href="/dashboard">Back to documents</Link></Button></div></main>;

  return <main className="flex min-h-screen flex-col bg-[#07111f]">
    <header className="border-b border-white/10"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4"><div className="flex min-w-0 items-center gap-4"><Link href="/dashboard" aria-label="Back to documents" className="text-slate-400 hover:text-white"><ArrowLeft /></Link><div className="min-w-0"><p className="font-semibold">Document chat</p><p className="truncate text-xs text-slate-500">{selectedNames.length ? selectedNames.join(" · ") : `${documentIds.length} selected document${documentIds.length === 1 ? "" : "s"}`}</p></div></div><div className="flex gap-2">{conversationId ? <Button variant="secondary" aria-label="Delete conversation" className="text-red-200" onClick={() => void deleteCurrentConversation()}><Trash2 className="size-4" /></Button> : null}<Button variant="secondary" onClick={newConversation}><Plus className="mr-2 size-4" />New chat</Button></div></div></header>
    <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8">
      {messages.length === 0 ? <div className="my-auto py-12 text-center"><Sparkles className="mx-auto size-9 text-cyan-300" /><h1 className="mt-5 text-3xl font-semibold">Ask from your evidence</h1><p className="mx-auto mt-3 max-w-xl text-slate-400">Answers use only the selected PDFs. If the evidence is missing, Archive AI will say so.</p><div className="mx-auto mt-8 grid max-w-2xl gap-3 sm:grid-cols-3">{suggestions.map((suggestion) => <button key={suggestion} disabled={!user} onClick={() => void ask(suggestion)} className="rounded-2xl border border-white/10 bg-white/[.035] p-4 text-left text-sm leading-6 hover:border-cyan-300/30 hover:bg-cyan-300/5">{suggestion}</button>)}</div></div> : <div className="space-y-6">{messages.map((message) => <article key={message.id} className={message.role === "user" ? "ml-auto max-w-2xl rounded-3xl bg-cyan-300 px-5 py-4 text-slate-950" : "max-w-3xl"}><p className="whitespace-pre-wrap leading-7">{message.content || <span className="text-slate-500">Preparing answer…</span>}</p>{message.unsupported ? <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/10 p-3 text-sm text-amber-100">The selected documents did not provide sufficiently relevant evidence.</p> : null}{message.sources.length > 0 ? <div className="mt-5 space-y-2"><p className="text-xs font-semibold uppercase tracking-[.16em] text-slate-500">Sources</p>{message.sources.map((source) => <details key={source.sourceId} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><summary className="cursor-pointer text-sm font-semibold text-cyan-200">{source.documentName} · page {source.pageNumber}{source.retrievalScore !== undefined ? ` · ${(source.retrievalScore * 100).toFixed(0)}%` : ""}</summary><p className="mt-3 text-sm leading-6 text-slate-400">{source.excerpt}</p></details>)}</div> : null}</article>)}{status !== "idle" ? <p role="status" className="text-sm text-cyan-300">{status === "retrieving" ? "Searching selected documents…" : "Writing grounded answer…"}</p> : null}{error ? <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p> : null}<div ref={endRef} /></div>}
    </section>
    <div className="sticky bottom-0 border-t border-white/10 bg-[#07111f]/95 px-5 py-4 backdrop-blur"><form onSubmit={submit} className="mx-auto flex max-w-4xl gap-3"><label htmlFor="question" className="sr-only">Question</label><textarea id="question" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={1} maxLength={4000} placeholder="Ask a question about the selected documents…" className="min-h-12 flex-1 resize-none rounded-2xl border border-white/15 bg-white/[.045] px-4 py-3 outline-none focus:border-cyan-300" /><Button aria-label="Send question" disabled={!user || !question.trim() || status !== "idle"}><Send className="size-4" /></Button></form></div>
  </main>;
}
