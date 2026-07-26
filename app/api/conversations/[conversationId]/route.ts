import { verifyRequest } from "@/lib/auth/verify-request";
import { deleteConversation, getConversationWithMessages } from "@/lib/conversations/repository";
import { errorResponse, successResponse } from "@/lib/errors/api-response";

export async function GET(request: Request, context: { params: Promise<{ conversationId: string }> }): Promise<Response> {
  try { const user = await verifyRequest(request); const { conversationId } = await context.params; return successResponse(await getConversationWithMessages(conversationId, user.uid)); }
  catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ conversationId: string }> }): Promise<Response> {
  try { const user = await verifyRequest(request); const { conversationId } = await context.params; await deleteConversation(conversationId, user.uid); return successResponse({ deleted: true }); }
  catch (error) { return errorResponse(error); }
}
