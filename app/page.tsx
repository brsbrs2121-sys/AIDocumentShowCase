import Link from "next/link";
import { ArrowRight, FileSearch, Layers3, Quote, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const features = [
  { icon: FileSearch, title: "Page-aware processing", text: "PDFs become clean, searchable chunks while preserving document and page metadata." },
  { icon: Layers3, title: "Focused retrieval", text: "Semantic search selects only the strongest evidence from the documents you choose." },
  { icon: Quote, title: "Verifiable answers", text: "Every supported answer links back to the real document name, page, and excerpt." },
  { icon: ShieldCheck, title: "Secure by design", text: "Server-side authorization and user-scoped vector filters keep each workspace isolated." },
];

export default function Home(): React.ReactElement {
  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_75%_20%,rgba(34,211,238,.14),transparent_28%),radial-gradient(circle_at_15%_70%,rgba(99,102,241,.12),transparent_30%),#07111f]">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6" aria-label="Main navigation">
        <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight"><span className="grid size-9 place-items-center rounded-xl bg-cyan-300 text-slate-950">A</span>Archive AI</Link>
        <Button asChild variant="secondary"><Link href="/dashboard">Open workspace</Link></Button>
      </nav>
      <section className="mx-auto grid max-w-6xl gap-14 px-6 pb-24 pt-20 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:pt-28">
        <div>
          <p className="mb-6 text-sm font-semibold uppercase tracking-[.22em] text-cyan-300">Document intelligence, grounded in evidence</p>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.03] tracking-[-.045em] text-white sm:text-7xl">Ask your documents. Verify every answer.</h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">Turn PDFs into a private knowledge workspace. Archive AI retrieves the most relevant passages, answers only from that evidence, and shows the page behind every claim.</p>
          <div className="mt-9 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/dashboard">Start with your PDFs <ArrowRight className="ml-2 size-4" /></Link></Button><Button asChild size="lg" variant="secondary"><a href="#how-it-works">See how RAG works</a></Button></div>
        </div>
        <div className="rounded-[2rem] border border-white/10 bg-white/[.055] p-4 shadow-2xl shadow-cyan-950/40 backdrop-blur">
          <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-500">Answer preview</p>
            <p className="mt-5 text-lg leading-8 text-slate-100">The proposed system reduces review time by routing low-confidence cases to a human specialist.</p>
            <div className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-300/[.07] p-4"><p className="text-sm font-semibold text-cyan-200">Operations Guide · page 18</p><p className="mt-2 text-sm leading-6 text-slate-400">“Cases below the confidence threshold are escalated for manual review…”</p></div>
          </div>
        </div>
      </section>
      <section id="how-it-works" className="border-t border-white/10 bg-slate-950/35 py-24">
        <div className="mx-auto max-w-6xl px-6"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Simple RAG, serious controls</p><h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Your files become evidence, not a guessing game.</h2><p className="mt-5 max-w-2xl text-lg leading-8 text-slate-400">RAG means retrieval-augmented generation: the system finds relevant passages first, then gives those passages to the AI to form a focused answer.</p>
          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">{features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-3xl border border-white/10 bg-white/[.035] p-6"><Icon className="size-6 text-cyan-300" aria-hidden="true" /><h3 className="mt-8 text-lg font-semibold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-400">{text}</p></article>)}</div>
        </div>
      </section>
    </main>
  );
}
