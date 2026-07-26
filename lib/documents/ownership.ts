import { AppError } from "@/lib/errors/app-error";

export function assertDocumentOwner(recordUserId: unknown, authenticatedUserId: string): void {
  if (typeof recordUserId !== "string" || recordUserId !== authenticatedUserId) {
    throw new AppError({ code: "DOCUMENT_NOT_FOUND", userMessage: "The document was not found.", statusCode: 404 });
  }
}
