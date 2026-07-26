import "server-only";
import { getEmbeddingEnv } from "@/lib/config/env";
import { AppError } from "@/lib/errors/app-error";
import { requestJson } from "@/lib/ai/http/request";
import type { EmbeddingProvider, EmbeddingResult } from "./provider";

interface EmbeddingResponse { data: Array<{ embedding: number[]; index: number }>; model: string }

export class OpenAICompatibleEmbeddingProvider implements EmbeddingProvider {
  async embed(inputs: readonly string[]): Promise<EmbeddingResult> {
    const env = getEmbeddingEnv();
    if (inputs.length === 0 || inputs.some((input) => input.trim().length === 0)) {
      throw new AppError({ code: "INVALID_EMBEDDING_INPUT", userMessage: "Embedding input cannot be empty.", statusCode: 400 });
    }
    if (inputs.some((input) => input.length > env.EMBEDDING_MAX_INPUT_CHARS)) {
      throw new AppError({ code: "EMBEDDING_INPUT_TOO_LONG", userMessage: "A document chunk exceeds the embedding provider input limit.", statusCode: 422 });
    }
    const response = await requestJson<EmbeddingResponse>({
      url: `${env.EMBEDDING_BASE_URL.replace(/\/$/, "")}/embeddings`,
      apiKey: env.EMBEDDING_API_KEY,
      operation: "create_embeddings",
      body: { model: env.EMBEDDING_MODEL, input: inputs, dimensions: env.EMBEDDING_DIMENSION },
    });
    const embeddings = [...response.data].sort((a, b) => a.index - b.index).map((item) => item.embedding);
    if (embeddings.length !== inputs.length || embeddings.some((item) => item.length !== env.EMBEDDING_DIMENSION)) {
      throw new AppError({ code: "EMBEDDING_DIMENSION_MISMATCH", userMessage: "The embedding provider returned an unexpected result.", statusCode: 502 });
    }
    return { embeddings, model: response.model, dimension: env.EMBEDDING_DIMENSION };
  }
}
