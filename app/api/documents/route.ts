import { errorResponse, successResponse } from "@/lib/errors/api-response";
import { verifyRequest } from "@/lib/auth/verify-request";
import { listUserDocuments } from "@/lib/documents/repository";
import { logger } from "@/lib/logging/logger";
import { ensureUserProfile } from "@/lib/users/repository";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await verifyRequest(request);
    await ensureUserProfile(user);
    return successResponse(await listUserDocuments(user.uid));
  } catch (error) {
    logger.error("documents_list_failed");
    return errorResponse(error);
  }
}
