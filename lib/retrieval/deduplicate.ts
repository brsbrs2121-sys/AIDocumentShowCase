import type { RetrievedChunk } from "./types";

function words(text: string): Set<string> {
  return new Set(text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean));
}

function similarity(left: string, right: string): number {
  const a = words(left);
  const b = words(right);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  a.forEach((word) => { if (b.has(word)) intersection += 1; });
  return intersection / (a.size + b.size - intersection);
}

export function deduplicateRetrievedChunks(chunks: readonly RetrievedChunk[], threshold = 0.9): RetrievedChunk[] {
  const unique: RetrievedChunk[] = [];
  const hashes = new Set<string>();
  for (const chunk of [...chunks].sort((a, b) => b.score - a.score)) {
    if (hashes.has(chunk.contentHash) || unique.some((existing) => similarity(existing.text, chunk.text) >= threshold)) continue;
    hashes.add(chunk.contentHash);
    unique.push(chunk);
  }
  return unique;
}
