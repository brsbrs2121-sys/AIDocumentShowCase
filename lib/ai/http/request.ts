import "server-only";
import { AppError } from "@/lib/errors/app-error";

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export async function requestJson<T>(options: {
  url: string;
  apiKey: string;
  body: unknown;
  operation: string;
  timeoutMs?: number;
  maxAttempts?: number;
}): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const maxAttempts = options.maxAttempts ?? 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(options.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(options.body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) return await response.json() as T;
      if (!RETRYABLE_STATUSES.has(response.status) || attempt === maxAttempts) {
        throw new AppError({
          code: "PROVIDER_REQUEST_FAILED",
          userMessage: "An AI provider request failed.",
          statusCode: response.status === 429 ? 429 : 502,
          metadata: { operation: options.operation, providerStatus: response.status },
        });
      }
    } catch (error) {
      if (error instanceof AppError || attempt === maxAttempts) {
        if (error instanceof AppError) throw error;
        throw new AppError({
          code: "PROVIDER_UNAVAILABLE",
          userMessage: "An AI provider is temporarily unavailable.",
          statusCode: 503,
          cause: error,
          metadata: { operation: options.operation },
        });
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1) + Math.random() * 100));
  }
  throw new Error("Unreachable provider retry state");
}
