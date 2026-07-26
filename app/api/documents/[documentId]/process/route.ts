import { verifyRequest } from "@/lib/auth/verify-request";
import { processDocument } from "@/lib/documents/processing";
import { errorResponse, successResponse } from "@/lib/errors/api-response";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";
import { getRagEnv } from "@/lib/config/env";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request, context: { params: Promise<{ documentId: string }> }): Promise<Response> {
  try {
    const user = await verifyRequest(request);
    enforceRateLimit("process", user.uid, getRagEnv().PROCESS_RATE_LIMIT_PER_MINUTE);
    const { documentId } = await context.params;
    return successResponse(await processDocument(documentId, user.uid));
  } catch (error) {
    return errorResponse(error);
  }
}
