import { describe, expect, it } from "vitest";
import { deduplicateRetrievedChunks } from "@/lib/retrieval/deduplicate";
import type { RetrievedChunk } from "@/lib/retrieval/types";

function chunk(overrides: Partial<RetrievedChunk>): RetrievedChunk {
  return { chunkId: "chunk", documentId: "doc", userId: "user", documentName: "guide.pdf", pageNumber: 1, chunkIndex: 0, text: "alpha beta gamma", contentHash: "hash", score: 0.8, ...overrides };
}

describe("retrieval deduplication", () => {
  it("keeps the highest scoring duplicate content hash", () => {
    const result = deduplicateRetrievedChunks([chunk({ chunkId: "low", score: 0.75 }), chunk({ chunkId: "high", score: 0.95 })]);
    expect(result.map((item) => item.chunkId)).toEqual(["high"]);
  });

  it("removes near-identical text but preserves distinct evidence", () => {
    const result = deduplicateRetrievedChunks([
      chunk({ chunkId: "a", contentHash: "a", text: "The project requires a documented security review before launch.", score: 0.9 }),
      chunk({ chunkId: "b", contentHash: "b", text: "The project requires a documented security review before launch!", score: 0.85 }),
      chunk({ chunkId: "c", contentHash: "c", text: "Deployment occurs in the European region.", score: 0.8 }),
    ]);
    expect(result.map((item) => item.chunkId)).toEqual(["a", "c"]);
  });
});
