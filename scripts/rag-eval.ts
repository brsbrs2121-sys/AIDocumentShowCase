import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { getOwnedReadyDocuments } from "@/lib/documents/repository";
import { retrieveRelevantChunks } from "@/lib/retrieval/retrieve";
import { buildGroundedPrompt, mapAnswerCitations, UNSUPPORTED_ANSWER } from "@/lib/ai/prompts/grounded-answer";
import { createChatCompletion } from "@/lib/ai/openrouter/client";
import type { CitationSource } from "@/types/domain";

const caseSchema = z.object({
  name: z.string().min(1),
  userId: z.string().min(1),
  documentIds: z.array(z.string().min(1)).min(1),
  question: z.string().min(2),
  expectedAnswerTerms: z.array(z.string().min(1)).default([]),
  expectedPage: z.number().int().positive().optional(),
});
const suiteSchema = z.object({ cases: z.array(caseSchema).min(1) });

function help(): void {
  console.info("Usage: npm run rag:evaluate -- <path-to-eval-cases.json>");
  console.info("Copy scripts/eval-cases.example.json, then use real user and ready-document IDs.");
}

async function main(): Promise<void> {
  const requestedPath = process.argv[2];
  if (!requestedPath || requestedPath === "--help") { help(); return; }
  const inputPath = resolve(process.cwd(), requestedPath);
  const suite = suiteSchema.parse(JSON.parse(await readFile(inputPath, "utf8")) as unknown);
  const reports = [];

  for (const evaluation of suite.cases) {
    const totalStartedAt = performance.now();
    await getOwnedReadyDocuments(evaluation.documentIds, evaluation.userId);
    const retrievalStartedAt = performance.now();
    const chunks = await retrieveRelevantChunks(evaluation.question, evaluation.userId, evaluation.documentIds);
    const retrievalMs = Math.round(performance.now() - retrievalStartedAt);
    let answer = UNSUPPORTED_ANSWER;
    let model: string | null = null;
    let llmMs = 0;
    let citations: CitationSource[] = [];
    if (chunks.length > 0) {
      const prompt = buildGroundedPrompt(evaluation.question, chunks);
      const llmStartedAt = performance.now();
      const completion = await createChatCompletion([{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }]);
      llmMs = Math.round(performance.now() - llmStartedAt);
      answer = completion.content.trim() || UNSUPPORTED_ANSWER;
      model = completion.model;
      citations = mapAnswerCitations(answer, prompt.sources);
      if (answer !== UNSUPPORTED_ANSWER && citations.length === 0) answer = UNSUPPORTED_ANSWER;
    }
    const normalizedAnswer = answer.toLocaleLowerCase();
    const matchingTerms = evaluation.expectedAnswerTerms.filter((term) => normalizedAnswer.includes(term.toLocaleLowerCase()));
    reports.push({
      name: evaluation.name,
      question: evaluation.question,
      documentIds: evaluation.documentIds,
      expectedPage: evaluation.expectedPage ?? null,
      expectedPageRetrieved: evaluation.expectedPage === undefined ? null : chunks.some((chunk) => chunk.pageNumber === evaluation.expectedPage),
      expectedAnswerTerms: evaluation.expectedAnswerTerms,
      matchedAnswerTerms: matchingTerms,
      answerTermMatchRate: evaluation.expectedAnswerTerms.length === 0 ? null : matchingTerms.length / evaluation.expectedAnswerTerms.length,
      retrievedChunks: chunks.map((chunk) => ({ documentName: chunk.documentName, pageNumber: chunk.pageNumber, score: chunk.score, excerpt: chunk.text.slice(0, 240) })),
      answer,
      citations,
      model,
      latencyMs: { retrieval: retrievalMs, llm: llmMs, total: Math.round(performance.now() - totalStartedAt) },
    });
  }
  console.info(JSON.stringify({ evaluatedAt: new Date().toISOString(), caseCount: reports.length, reports }, null, 2));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown evaluation error";
  console.error(JSON.stringify({ error: message }));
  process.exitCode = 1;
});
