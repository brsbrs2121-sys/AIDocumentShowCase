import { verifyRequest } from "@/lib/auth/verify-request";
import { listUserConversations } from "@/lib/conversations/repository";
import { errorResponse, successResponse } from "@/lib/errors/api-response";

export async function GET(request: Request): Promise<Response> {
  try { const user = await verifyRequest(request); return successResponse(await listUserConversations(user.uid)); }
  catch (error) { return errorResponse(error); }
}
