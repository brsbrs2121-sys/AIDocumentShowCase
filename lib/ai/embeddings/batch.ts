import type { DocumentChunk } from "@/types/domain";
import type { EmbeddingProvider } from "./provider";

export interface EmbeddedChunk { chunk: DocumentChunk; vector: number[] }

export async function createEmbeddings(chunks: readonly DocumentChunk[], provider: EmbeddingProvider, batchSize: number): Promise<EmbeddedChunk[]> {
  const output: EmbeddedChunk[] = [];
  for (let index = 0; index < chunks.length; index += batchSize) {
    const batch = chunks.slice(index, index + batchSize);
    const result = await provider.embed(batch.map((chunk) => chunk.text));
    batch.forEach((chunk, batchIndex) => output.push({ chunk, vector: result.embeddings[batchIndex]! }));
  }
  return output;
}
