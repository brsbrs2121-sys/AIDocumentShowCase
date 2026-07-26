import "server-only";
import { getQdrantClient } from "@/lib/qdrant/client";
import { getQdrantEnv } from "@/lib/config/env";
import { AppError } from "@/lib/errors/app-error";
import type { EmbeddedChunk } from "@/lib/ai/embeddings/batch";
import { toQdrantPoint } from "@/lib/qdrant/points";

const UPSERT_BATCH_SIZE = 64;

export function documentFilter(userId: string, documentId: string) {
  return { must: [{ key: "userId", match: { value: userId } }, { key: "documentId", match: { value: documentId } }] };
}

export async function deleteDocumentVectors(userId: string, documentId: string): Promise<void> {
  const client = getQdrantClient();
  const { QDRANT_COLLECTION_NAME: collection } = getQdrantEnv();
  const collections = await client.getCollections();
  if (!collections.collections.some((item) => item.name === collection)) return;
  await client.delete(collection, { wait: true, filter: documentFilter(userId, documentId) });
}

function vectorSize(vectors: unknown): number | undefined {
  if (typeof vectors !== "object" || vectors === null || !("size" in vectors)) return undefined;
  return typeof vectors.size === "number" ? vectors.size : undefined;
}

export async function ensureQdrantCollection(dimension: number): Promise<void> {
  const client = getQdrantClient();
  const { QDRANT_COLLECTION_NAME: collection } = getQdrantEnv();
  const collections = await client.getCollections();
  if (!collections.collections.some((item) => item.name === collection)) {
    await client.createCollection(collection, { vectors: { size: dimension, distance: "Cosine" }, on_disk_payload: true });
  } else {
    const info = await client.getCollection(collection);
    const existingSize = vectorSize(info.config.params.vectors);
    if (existingSize !== dimension) {
      throw new AppError({
        code: "QDRANT_DIMENSION_MISMATCH",
        userMessage: `The Qdrant collection uses dimension ${existingSize ?? "unknown"}, but the embedding model requires ${dimension}. Create a migrated collection before processing.`,
        statusCode: 503,
        metadata: { configuredDimension: dimension, existingDimension: existingSize },
      });
    }
  }
  const info = await client.getCollection(collection);
  for (const field of ["userId", "documentId"] as const) {
    if (!(field in info.payload_schema)) await client.createPayloadIndex(collection, { field_name: field, field_schema: "keyword", wait: true });
  }
}

async function existingDocumentPointIds(userId: string, documentId: string): Promise<Array<string | number>> {
  const client = getQdrantClient();
  const { QDRANT_COLLECTION_NAME: collection } = getQdrantEnv();
  const ids: Array<string | number> = [];
  let offset: string | number | Record<string, unknown> | null | undefined;
  do {
    const result = await client.scroll(collection, { filter: documentFilter(userId, documentId), limit: 100, offset, with_payload: false, with_vector: false });
    ids.push(...result.points.map((point) => point.id));
    offset = result.next_page_offset;
  } while (offset !== undefined && offset !== null);
  return ids;
}

export async function indexChunks(chunks: readonly EmbeddedChunk[], userId: string, documentId: string): Promise<void> {
  if (chunks.length === 0) throw new AppError({ code: "NO_CHUNKS_TO_INDEX", userMessage: "No searchable text was found in the PDF.", statusCode: 422 });
  const dimension = chunks[0]!.vector.length;
  await ensureQdrantCollection(dimension);
  const client = getQdrantClient();
  const { QDRANT_COLLECTION_NAME: collection } = getQdrantEnv();
  const previousIds = await existingDocumentPointIds(userId, documentId);
  const newIds = new Set(chunks.map(({ chunk }) => chunk.chunkId));

  for (let index = 0; index < chunks.length; index += UPSERT_BATCH_SIZE) {
    const batch = chunks.slice(index, index + UPSERT_BATCH_SIZE);
    await client.upsert(collection, {
      wait: true,
      points: batch.map(toQdrantPoint),
    });
  }

  const staleIds = previousIds.filter((id) => !newIds.has(String(id)));
  if (staleIds.length > 0) await client.delete(collection, { wait: true, points: staleIds });
}
