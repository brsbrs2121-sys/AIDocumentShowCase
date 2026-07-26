import "server-only";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { deleteDocumentVectors } from "@/lib/qdrant/indexing";
import { logger } from "@/lib/logging/logger";
import { AppError } from "@/lib/errors/app-error";
import { getOwnedDocument } from "./repository";

export interface DocumentDeletionDependencies {
  deleteVectors(): Promise<void>;
  deleteStorage(): Promise<void>;
  deleteMetadata(): Promise<void>;
}

export async function runDocumentDeletion(dependencies: DocumentDeletionDependencies): Promise<void> {
  await dependencies.deleteVectors();
  await dependencies.deleteStorage();
  await dependencies.deleteMetadata();
}

function isStorageNotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return error.code === 404 || error.code === "404";
}

export async function deleteDocumentAndData(documentId: string, userId: string): Promise<void> {
  const startedAt = performance.now();
  const document = await getOwnedDocument(documentId, userId);
  try {
    await runDocumentDeletion({
      deleteVectors: () => document.chunkCount > 0 ? deleteDocumentVectors(userId, documentId) : Promise.resolve(),
      deleteStorage: async () => {
        try { await firebaseAdmin.storage().bucket().file(document.storagePath).delete(); }
        catch (error) { if (!isStorageNotFound(error)) throw error; }
      },
      deleteMetadata: async () => { await firebaseAdmin.firestore().collection("documents").doc(documentId).delete(); },
    });
    logger.info("document_deletion_completed", { documentId, userId, durationMs: Math.round(performance.now() - startedAt) });
  } catch (error) {
    logger.error("document_deletion_failed", { documentId, userId, durationMs: Math.round(performance.now() - startedAt) });
    throw new AppError({ code: "DOCUMENT_DELETE_FAILED", userMessage: "The document could not be completely deleted. It is safe to retry.", statusCode: 502, cause: error, metadata: { documentId } });
  }
}
