import { describe, expect, it } from "vitest";
import { buildRetrievalFilter } from "@/lib/retrieval/retrieve";

describe("Qdrant retrieval filter", () => {
  it("always requires the authenticated user and selected document IDs", () => {
    expect(buildRetrievalFilter("user-42", ["doc-a", "doc-b"])).toEqual({ must: [
      { key: "userId", match: { value: "user-42" } },
      { key: "documentId", match: { any: ["doc-a", "doc-b"] } },
    ] });
  });
});
