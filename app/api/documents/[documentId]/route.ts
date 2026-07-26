import { verifyRequest } from "@/lib/auth/verify-request";
import { getOwnedDocument } from "@/lib/documents/repository";
import { deleteDocumentAndData } from "@/lib/documents/deletion";
import { errorResponse, successResponse } from "@/lib/errors/api-response";

export async function GET(request: Request, context: { params: Promise<{ documentId: string }> }): Promise<Response> {
  try { const user = await verifyRequest(request); const { documentId } = await context.params; return successResponse(await getOwnedDocument(documentId, user.uid)); }
  catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ documentId: string }> }): Promise<Response> {
  try { const user = await verifyRequest(request); const { documentId } = await context.params; await deleteDocumentAndData(documentId, user.uid); return successResponse({ deleted: true }); }
  catch (error) { return errorResponse(error); }
}
