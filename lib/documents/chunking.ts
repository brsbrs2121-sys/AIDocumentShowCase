import { createHash } from "node:crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { DocumentChunk } from "@/types/domain";
import type { ExtractedPage } from "./pdf-extraction";

const APPROXIMATE_CHARACTERS_PER_TOKEN = 4;

export interface ChunkingOptions {
  documentId: string;
  documentName: string;
  userId: string;
  chunkSizeTokens: number;
  chunkOverlapTokens: number;
  embeddingModel: string;
  embeddingDimension: number;
}

export function contentHash(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function stablePointId(input: string): string {
  const bytes = Buffer.from(createHash("sha256").update(input, "utf8").digest("hex").slice(0, 32), "hex");
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function splitDocumentIntoChunks(pages: readonly ExtractedPage[], options: ChunkingOptions): Promise<DocumentChunk[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: options.chunkSizeTokens * APPROXIMATE_CHARACTERS_PER_TOKEN,
    chunkOverlap: options.chunkOverlapTokens * APPROXIMATE_CHARACTERS_PER_TOKEN,
    separators: ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " ", ""],
  });
  const chunks: DocumentChunk[] = [];
  for (const page of pages) {
    if (!page.text.trim()) continue;
    const pageChunks = await splitter.splitText(page.text);
    pageChunks.forEach((text, chunkIndex) => {
      const hash = contentHash(text);
      chunks.push({
        chunkId: stablePointId(`${options.documentId}:${page.pageNumber}:${chunkIndex}:${hash}`),
        documentId: options.documentId,
        userId: options.userId,
        documentName: options.documentName,
        pageNumber: page.pageNumber,
        chunkIndex,
        text,
        tokenEstimate: Math.ceil(text.length / APPROXIMATE_CHARACTERS_PER_TOKEN),
        contentHash: hash,
        embeddingModel: options.embeddingModel,
        embeddingDimension: options.embeddingDimension,
      });
    });
  }
  return chunks;
}
