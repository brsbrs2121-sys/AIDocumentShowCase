import { describe, expect, it } from "vitest";
import { contentHash, splitDocumentIntoChunks, stablePointId } from "@/lib/documents/chunking";

const options = { documentId: "doc-1", documentName: "guide.pdf", userId: "user-1", chunkSizeTokens: 20, chunkOverlapTokens: 5, embeddingModel: "test-model", embeddingDimension: 3 };

describe("page-aware chunking", () => {
  it("never combines pages and preserves complete metadata", async () => {
    const chunks = await splitDocumentIntoChunks([{ pageNumber: 1, text: "Alpha ".repeat(30) }, { pageNumber: 2, text: "Beta ".repeat(30) }], options);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((chunk) => chunk.pageNumber === 1 ? !chunk.text.includes("Beta") : !chunk.text.includes("Alpha"))).toBe(true);
    expect(new Set(chunks.map((chunk) => chunk.pageNumber))).toEqual(new Set([1, 2]));
    expect(chunks[0]).toMatchObject({ documentId: "doc-1", documentName: "guide.pdf", userId: "user-1", embeddingModel: "test-model", embeddingDimension: 3 });
  });

  it("skips blank pages", async () => {
    expect(await splitDocumentIntoChunks([{ pageNumber: 1, text: "" }], options)).toEqual([]);
  });

  it("produces stable hashes and UUID-compatible point IDs", () => {
    expect(contentHash("same text")).toBe(contentHash("same text"));
    expect(contentHash("same text")).not.toBe(contentHash("different text"));
    expect(stablePointId("stable")).toBe(stablePointId("stable"));
    expect(stablePointId("stable")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
