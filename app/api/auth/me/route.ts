import { errorResponse, successResponse } from "@/lib/errors/api-response";
import { verifyRequest } from "@/lib/auth/verify-request";
import { ensureUserProfile } from "@/lib/users/repository";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await verifyRequest(request);
    await ensureUserProfile(user);
    return successResponse({ uid: user.uid, email: user.email ?? null, name: user.name ?? null });
  } catch (error) {
    return errorResponse(error);
  }
}
