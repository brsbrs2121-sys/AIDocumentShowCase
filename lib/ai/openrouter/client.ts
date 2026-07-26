import "server-only";
import { getOpenRouterEnv } from "@/lib/config/env";
import { requestJson } from "@/lib/ai/http/request";
import { AppError } from "@/lib/errors/app-error";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }
interface ChatResponse { choices: Array<{ message: { content: string } }>; model: string }

export async function createChatCompletion(messages: readonly ChatMessage[]): Promise<{ content: string; model: string }> {
  const env = getOpenRouterEnv();
  const result = await requestJson<ChatResponse>({
    url: `${env.OPENROUTER_BASE_URL.replace(/\/$/, "")}/chat/completions`,
    apiKey: env.OPENROUTER_API_KEY,
    operation: "chat_completion",
    body: { model: env.OPENROUTER_MODEL, messages, temperature: 0.1 },
    timeoutMs: 60_000,
  });
  return { content: result.choices[0]?.message.content ?? "", model: result.model };
}

function extractDelta(value: unknown): string {
  if (typeof value !== "object" || value === null || !("choices" in value) || !Array.isArray(value.choices)) return "";
  const choice = value.choices[0];
  if (typeof choice !== "object" || choice === null || !("delta" in choice)) return "";
  const delta = choice.delta;
  return typeof delta === "object" && delta !== null && "content" in delta && typeof delta.content === "string" ? delta.content : "";
}

export async function* streamChatCompletion(messages: readonly ChatMessage[]): AsyncGenerator<string> {
  const env = getOpenRouterEnv();
  let response: Response | undefined;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      response = await fetch(`${env.OPENROUTER_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: env.OPENROUTER_MODEL, messages, temperature: 0.1, stream: true }),
        signal: AbortSignal.timeout(90_000),
      });
      if (response.ok) break;
      if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 3) {
        throw new AppError({ code: "OPENROUTER_REQUEST_FAILED", userMessage: "The answer provider could not complete the request.", statusCode: response.status === 429 ? 429 : 502, metadata: { providerStatus: response.status } });
      }
    } catch (error) {
      if (error instanceof AppError || attempt === 3) {
        if (error instanceof AppError) throw error;
        throw new AppError({ code: "OPENROUTER_UNAVAILABLE", userMessage: "The answer provider is temporarily unavailable.", statusCode: 503, cause: error });
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** (attempt - 1)));
  }
  if (!response?.ok || !response.body) throw new AppError({ code: "OPENROUTER_EMPTY_STREAM", userMessage: "The answer provider returned no content.", statusCode: 502 });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = done ? "" : (lines.pop() ?? "");
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const delta = extractDelta(JSON.parse(data) as unknown);
        if (delta) yield delta;
      } catch {
        continue;
      }
    }
    if (done) return;
  }
}
