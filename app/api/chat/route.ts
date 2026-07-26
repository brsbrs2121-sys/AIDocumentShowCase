import { z } from "zod";
import { verifyRequest } from "@/lib/auth/verify-request";
import { getOwnedReadyDocuments } from "@/lib/documents/repository";
import { getOrCreateConversation, addMessage } from "@/lib/conversations/repository";
import { retrieveRelevantChunks } from "@/lib/retrieval/retrieve";
import { buildGroundedPrompt, mapAnswerCitations, UNSUPPORTED_ANSWER } from "@/lib/ai/prompts/grounded-answer";
import { streamChatCompletion } from "@/lib/ai/openrouter/client";
import { errorResponse } from "@/lib/errors/api-response";
import { AppError, toAppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";
import { getRagEnv } from "@/lib/config/env";

export const runtime = "nodejs";
export const maxDuration = 120;

const chatSchema = z.object({
  question: z.string().trim().min(2).max(4000),
  documentIds: z.array(z.string().min(1).max(200)).min(1).max(20).refine((ids) => new Set(ids).size === ids.length, "Document IDs must be unique"),
  conversationId: z.string().min(1).max(200).optional(),
});

function streamEvent(controller: ReadableStreamDefaultController<Uint8Array>, encoder: TextEncoder, event: unknown): void {
  controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await verifyRequest(request);
    enforceRateLimit("chat", user.uid, getRagEnv().CHAT_RATE_LIMIT_PER_MINUTE);
    const body = await request.json().catch((error: unknown) => { throw new AppError({ code: "INVALID_JSON", userMessage: "The chat request is not valid JSON.", statusCode: 400, cause: error }); });
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) throw new AppError({ code: "INVALID_CHAT_REQUEST", userMessage: "Enter a question and select at least one ready document.", statusCode: 400, cause: parsed.error });
    await getOwnedReadyDocuments(parsed.data.documentIds, user.uid);
    const conversation = await getOrCreateConversation({ conversationId: parsed.data.conversationId, userId: user.uid, selectedDocumentIds: parsed.data.documentIds, question: parsed.data.question });
    await addMessage(conversation.id, "user", parsed.data.question);

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        const startedAt = performance.now();
        try {
          streamEvent(controller, encoder, { type: "meta", conversationId: conversation.id });
          streamEvent(controller, encoder, { type: "status", status: "retrieving" });
          const retrievalStartedAt = performance.now();
          const chunks = await retrieveRelevantChunks(parsed.data.question, user.uid, parsed.data.documentIds);
          logger.info("chat_retrieval_completed", { userId: user.uid, conversationId: conversation.id, retrievedChunkCount: chunks.length, durationMs: Math.round(performance.now() - retrievalStartedAt) });
          if (chunks.length === 0) {
            await addMessage(conversation.id, "assistant", UNSUPPORTED_ANSWER);
            streamEvent(controller, encoder, { type: "delta", content: UNSUPPORTED_ANSWER });
            streamEvent(controller, encoder, { type: "unsupported" });
            streamEvent(controller, encoder, { type: "done" });
            controller.close();
            return;
          }

          const prompt = buildGroundedPrompt(parsed.data.question, chunks);
          streamEvent(controller, encoder, { type: "status", status: "answering" });
          const llmStartedAt = performance.now();
          let answer = "";
          for await (const delta of streamChatCompletion([{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }])) {
            answer += delta;
            streamEvent(controller, encoder, { type: "delta", content: delta });
          }
          if (!answer.trim()) answer = UNSUPPORTED_ANSWER;
          let sources = mapAnswerCitations(answer, prompt.sources);
          if (answer !== UNSUPPORTED_ANSWER && sources.length === 0) {
            answer = UNSUPPORTED_ANSWER;
            sources = [];
            streamEvent(controller, encoder, { type: "replace", content: answer });
          }
          await addMessage(conversation.id, "assistant", answer, sources);
          logger.info("chat_answer_completed", { userId: user.uid, conversationId: conversation.id, sourceCount: sources.length, llmDurationMs: Math.round(performance.now() - llmStartedAt), totalDurationMs: Math.round(performance.now() - startedAt) });
          streamEvent(controller, encoder, { type: "sources", sources });
          if (answer === UNSUPPORTED_ANSWER) streamEvent(controller, encoder, { type: "unsupported" });
          streamEvent(controller, encoder, { type: "done" });
        } catch (error) {
          const appError = toAppError(error);
          logger.error("chat_stream_failed", { userId: user.uid, conversationId: conversation.id, errorCode: appError.code });
          streamEvent(controller, encoder, { type: "error", code: appError.code, message: appError.userMessage });
        } finally {
          try { controller.close(); } catch { /* stream was already closed */ }
        }
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    return errorResponse(error);
  }
}
