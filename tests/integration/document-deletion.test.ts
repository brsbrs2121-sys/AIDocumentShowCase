import { describe, expect, it, vi } from "vitest";
import { runDocumentDeletion } from "@/lib/documents/deletion";

describe("document deletion cleanup", () => {
  it("removes vectors, storage, then metadata in retry-safe order", async () => {
    const order: string[] = [];
    await runDocumentDeletion({
      deleteVectors: vi.fn(async () => { order.push("vectors"); }),
      deleteStorage: vi.fn(async () => { order.push("storage"); }),
      deleteMetadata: vi.fn(async () => { order.push("metadata"); }),
    });
    expect(order).toEqual(["vectors", "storage", "metadata"]);
  });

  it("preserves later resources when vector cleanup fails", async () => {
    const deleteStorage = vi.fn(async () => undefined);
    const deleteMetadata = vi.fn(async () => undefined);
    await expect(runDocumentDeletion({ deleteVectors: async () => { throw new Error("Qdrant unavailable"); }, deleteStorage, deleteMetadata })).rejects.toThrow("Qdrant unavailable");
    expect(deleteStorage).not.toHaveBeenCalled();
    expect(deleteMetadata).not.toHaveBeenCalled();
  });

  it("does not delete metadata when storage cleanup fails", async () => {
    const deleteMetadata = vi.fn(async () => undefined);
    await expect(runDocumentDeletion({ deleteVectors: async () => undefined, deleteStorage: async () => { throw new Error("Storage unavailable"); }, deleteMetadata })).rejects.toThrow("Storage unavailable");
    expect(deleteMetadata).not.toHaveBeenCalled();
  });
});
