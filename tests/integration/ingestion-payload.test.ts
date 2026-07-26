import { describe, expect, it, vi } from "vitest";
import { splitDocumentIntoChunks } from "@/lib/documents/chunking";
import { createEmbeddings } from "@/lib/ai/embeddings/batch";
import { toQdrantPoint } from "@/lib/qdrant/points";
import type { EmbeddingProvider } from "@/lib/ai/embeddings/provider";

describe("ingestion payload flow", () => {
  it("batches mocked embeddings and builds page-aware Qdrant points", async () => {
    const chunks = await splitDocumentIntoChunks([{ pageNumber: 7, text: "Grounded evidence for a test document." }], { documentId: "doc-7", documentName: "evidence.pdf", userId: "user-7", chunkSizeTokens: 100, chunkOverlapTokens: 10, embeddingModel: "mock-model", embeddingDimension: 3 });
    const embed = vi.fn(async (inputs: readonly string[]) => ({ embeddings: inputs.map(() => [0.1, 0.2, 0.3]), model: "mock-model", dimension: 3 }));
    const provider: EmbeddingProvider = { embed };
    const embedded = await createEmbeddings(chunks, provider, 1);
    const points = embedded.map(toQdrantPoint);

    expect(embed).toHaveBeenCalledTimes(chunks.length);
    expect(points[0]).toMatchObject({ vector: [0.1, 0.2, 0.3], payload: { userId: "user-7", documentId: "doc-7", documentName: "evidence.pdf", pageNumber: 7, embeddingDimension: 3 } });
    expect(points[0]?.payload.text).toContain("Grounded evidence");
  });
});
