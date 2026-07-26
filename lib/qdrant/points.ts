import type { EmbeddedChunk } from "@/lib/ai/embeddings/batch";

export function toQdrantPoint({ chunk, vector }: EmbeddedChunk) {
  return {
    id: chunk.chunkId,
    vector,
    payload: {
      chunkId: chunk.chunkId, documentId: chunk.documentId, userId: chunk.userId,
      documentName: chunk.documentName, pageNumber: chunk.pageNumber, chunkIndex: chunk.chunkIndex,
      text: chunk.text, tokenEstimate: chunk.tokenEstimate, contentHash: chunk.contentHash,
      embeddingModel: chunk.embeddingModel, embeddingDimension: chunk.embeddingDimension,
    },
  };
}
