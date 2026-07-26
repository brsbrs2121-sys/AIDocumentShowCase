"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FileText, LogOut, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { firebaseClient } from "@/lib/firebase/client";
import { authenticatedFetch } from "@/lib/api/authenticated-fetch";
import { Button } from "@/components/ui/button";
import type { DocumentRecord } from "@/types/domain";

const stageLabels: Record<DocumentRecord["processingStage"], string> = { uploading: "Uploading", uploaded: "Awaiting processing", extracting: "Extracting text", chunking: "Chunking", embedding: "Creating embeddings", indexing: "Indexing", complete: "Ready", failed: "Failed" };

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentDashboard(): React.ReactElement {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const loadDocuments = useCallback(async (activeUser: User): Promise<void> => {
    try {
      setDocuments(await authenticatedFetch<DocumentRecord[]>(activeUser, "/api/documents"));
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Documents could not be loaded." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => onAuthStateChanged(firebaseClient.auth(), (activeUser) => {
    if (!activeUser) { router.replace("/login"); return; }
    setUser(activeUser);
    void loadDocuments(activeUser);
  }), [loadDocuments, router]);

  useEffect(() => {
    if (!user || !documents.some((document) => document.status === "processing")) return;
    const timer = window.setInterval(() => void loadDocuments(user), 1500);
    return () => window.clearInterval(timer);
  }, [documents, loadDocuments, user]);

  async function runProcessing(document: DocumentRecord, retry: boolean): Promise<void> {
    if (!user) return;
    setProcessingIds((current) => new Set(current).add(document.id));
    setDocuments((current) => current.map((item) => item.id === document.id ? { ...item, status: "processing", processingStage: "extracting", errorMessage: null } : item));
    try {
      const action = retry ? "retry" : "process";
      const processed = await authenticatedFetch<DocumentRecord>(user, `/api/documents/${document.id}/${action}`, { method: "POST" });
      setDocuments((current) => current.map((item) => item.id === document.id ? processed : item));
      setNotice({ tone: "success", text: `${document.originalFileName} is ready to search.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Document processing failed." });
      await loadDocuments(user);
    } finally {
      setProcessingIds((current) => { const next = new Set(current); next.delete(document.id); return next; });
    }
  }

  async function uploadFiles(files: FileList | File[]): Promise<void> {
    if (!user || files.length === 0) return;
    setUploading(true);
    setNotice(null);
    const body = new FormData();
    Array.from(files).forEach((file) => body.append("files", file));
    try {
      const uploaded = await authenticatedFetch<DocumentRecord[]>(user, "/api/documents/upload", { method: "POST", body });
      setDocuments((current) => [...uploaded, ...current]);
      setNotice({ tone: "success", text: `${uploaded.length} PDF${uploaded.length === 1 ? "" : "s"} uploaded. Processing has started.` });
      setUploading(false);
      for (const document of uploaded) await runProcessing(document, false);
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Upload failed." });
      await loadDocuments(user);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>): void { if (event.target.files) void uploadFiles(event.target.files); }
  function handleDrop(event: DragEvent<HTMLDivElement>): void { event.preventDefault(); setDragging(false); void uploadFiles(event.dataTransfer.files); }
  function toggleDocument(documentId: string): void { setSelectedIds((current) => { const next = new Set(current); if (next.has(documentId)) next.delete(documentId); else next.add(documentId); return next; }); }
  async function deleteDocument(document: DocumentRecord): Promise<void> {
    if (!user || !window.confirm(`Delete ${document.originalFileName}? The PDF, metadata, and all indexed vectors will be permanently removed.`)) return;
    setDeletingIds((current) => new Set(current).add(document.id)); setNotice(null);
    try {
      await authenticatedFetch<{ deleted: true }>(user, `/api/documents/${document.id}`, { method: "DELETE" });
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setSelectedIds((current) => { const next = new Set(current); next.delete(document.id); return next; });
      setNotice({ tone: "success", text: `${document.originalFileName} was deleted.` });
    } catch (error) { setNotice({ tone: "error", text: error instanceof Error ? error.message : "The document could not be deleted." }); }
    finally { setDeletingIds((current) => { const next = new Set(current); next.delete(document.id); return next; }); }
  }

  return (
    <main className="min-h-screen bg-[#07111f]">
      <header className="border-b border-white/10"><div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5"><span className="font-semibold">Archive AI</span><div className="flex items-center gap-3"><span className="hidden text-sm text-slate-400 sm:inline">{user?.email}</span><Button variant="secondary" onClick={() => void signOut(firebaseClient.auth())}><LogOut className="mr-2 size-4" />Sign out</Button></div></div></header>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-sm font-semibold uppercase tracking-[.18em] text-cyan-300">Document workspace</p><h1 className="mt-3 text-4xl font-semibold tracking-tight">Your source library</h1><p className="mt-3 text-slate-400">Upload text-based PDFs to extract, chunk, embed, and index them for search.</p></div><div className="flex gap-3"><Button variant="secondary" disabled={!user || loading} onClick={() => user && void loadDocuments(user)}><RefreshCw className="mr-2 size-4" />Refresh</Button><Button asChild={selectedIds.size > 0} disabled={selectedIds.size === 0}>{selectedIds.size > 0 ? <Link href={`/chat?documents=${encodeURIComponent([...selectedIds].join(","))}`}>Chat with {selectedIds.size}</Link> : <span>Select ready PDFs</span>}</Button></div></div>
        {notice ? <div role={notice.tone === "error" ? "alert" : "status"} className={`mt-7 rounded-2xl border p-4 text-sm ${notice.tone === "error" ? "border-red-400/20 bg-red-400/10 text-red-200" : "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"}`}>{notice.text}</div> : null}
        <div onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} className={`mt-8 grid min-h-56 place-items-center rounded-3xl border border-dashed p-8 text-center transition-colors ${dragging ? "border-cyan-300 bg-cyan-300/10" : "border-white/20 bg-white/[.025]"}`}>
          <div><UploadCloud className="mx-auto size-9 text-cyan-300" /><h2 className="mt-4 text-xl font-semibold">Drop PDFs here</h2><p className="mt-2 text-sm text-slate-400">PDF only · up to 20 MB per file · maximum 10 files</p><input ref={inputRef} className="sr-only" id="pdf-files" type="file" accept="application/pdf,.pdf" multiple onChange={handleInput} /><Button className="mt-5" disabled={uploading || !user} onClick={() => inputRef.current?.click()}>{uploading ? "Uploading…" : "Choose PDFs"}</Button></div>
        </div>
        <section className="mt-12" aria-labelledby="documents-heading"><h2 id="documents-heading" className="text-xl font-semibold">Documents <span className="text-slate-500">({documents.length})</span></h2>
          {loading ? <div className="mt-5 space-y-3" aria-label="Loading documents">{[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-2xl bg-white/5" />)}</div> : documents.length === 0 ? <div className="mt-5 rounded-3xl border border-white/10 bg-white/[.025] p-10 text-center"><FileText className="mx-auto size-8 text-slate-500" /><p className="mt-4 font-medium">No documents yet</p><p className="mt-2 text-sm text-slate-500">Upload your first PDF to start building the library.</p></div> : <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">{documents.map((document) => <article key={document.id} className="grid gap-3 border-b border-white/10 bg-white/[.025] p-5 last:border-0 sm:grid-cols-[auto_1fr_auto_auto_auto] sm:items-center"><input type="checkbox" aria-label={`Select ${document.originalFileName} for chat`} checked={selectedIds.has(document.id)} disabled={document.status !== "ready" || deletingIds.has(document.id)} onChange={() => toggleDocument(document.id)} className="size-4 accent-cyan-300" /><div className="min-w-0"><p className="truncate font-medium">{document.originalFileName}</p><p className="mt-1 text-sm text-slate-500">{formatBytes(document.fileSize)} · {new Date(document.createdAt).toLocaleDateString()} · {document.chunkCount} chunks</p></div><span className="text-sm text-slate-400">{document.pageCount > 0 ? `${document.pageCount} pages` : "Pages pending"}</span><span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${document.status === "failed" ? "bg-red-400/10 text-red-200" : document.status === "ready" ? "bg-emerald-400/10 text-emerald-200" : "bg-cyan-300/10 text-cyan-200"}`}>{stageLabels[document.processingStage]}</span><div className="flex gap-2">{document.status === "failed" || document.status === "uploaded" ? <Button variant="secondary" disabled={processingIds.has(document.id) || deletingIds.has(document.id)} onClick={() => void runProcessing(document, document.status === "failed")}>{document.status === "failed" ? "Retry" : "Process"}</Button> : null}<Button variant="secondary" className="text-red-200 hover:text-red-100" disabled={processingIds.has(document.id) || deletingIds.has(document.id) || document.status === "processing"} onClick={() => void deleteDocument(document)} aria-label={`Delete ${document.originalFileName}`}><Trash2 className="size-4" />{deletingIds.has(document.id) ? <span className="sr-only">Deleting</span> : null}</Button></div>{document.errorMessage ? <p className="text-sm text-red-200 sm:col-span-5">{document.errorMessage}</p> : null}</article>)}</div>}
        </section>
      </div>
    </main>
  );
}
