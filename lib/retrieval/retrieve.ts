import "server-only";
import { z } from "zod";
import { getRagEnv, getQdrantEnv } from "@/lib/config/env";
import { OpenAICompatibleEmbeddingProvider } from "@/lib/ai/embeddings/openai-compatible";
import { getQdrantClient } from "@/lib/qdrant/client";
import { AppError } from "@/lib/errors/app-error";
import { deduplicateRetrievedChunks } from "./deduplicate";
import type { RetrievedChunk } from "./types";

const payloadSchema = z.object({
  chunkId: z.string(), documentId: z.string(), userId: z.string(), documentName: z.string(),
  pageNumber: z.number().int().positive(), chunkIndex: z.number().int().nonnegative(), text: z.string().min(1), contentHash: z.string().min(1),
});

export function buildRetrievalFilter(userId: string, documentIds: readonly string[]) {
  return { must: [
    { key: "userId", match: { value: userId } },
    { key: "documentId", match: { any: [...documentIds] } },
  ] } as const;
}

export async function retrieveRelevantChunks(question: string, userId: string, documentIds: readonly string[]): Promise<RetrievedChunk[]> {
  const rag = getRagEnv();
  const embedding = await new OpenAICompatibleEmbeddingProvider().embed([question]);
  const vector = embedding.embeddings[0];
  if (!vector) throw new AppError({ code: "QUERY_EMBEDDING_FAILED", userMessage: "The question could not be prepared for search.", statusCode: 502 });
  const results = await getQdrantClient().search(getQdrantEnv().QDRANT_COLLECTION_NAME, {
    vector, filter: buildRetrievalFilter(userId, documentIds), limit: rag.RETRIEVAL_TOP_K * 2,
    score_threshold: rag.RETRIEVAL_MIN_SCORE, with_payload: true, with_vector: false,
  });
  const chunks: RetrievedChunk[] = [];
  for (const point of results) {
    const parsed = payloadSchema.safeParse(point.payload);
    if (!parsed.success || parsed.data.userId !== userId || !documentIds.includes(parsed.data.documentId)) continue;
    chunks.push({ ...parsed.data, score: point.score });
  }
  return deduplicateRetrievedChunks(chunks).slice(0, rag.RETRIEVAL_TOP_K);
}
