export interface EmbeddingResult {
  embeddings: number[][];
  model: string;
  dimension: number;
}

export interface EmbeddingProvider {
  embed(inputs: readonly string[]): Promise<EmbeddingResult>;
}
