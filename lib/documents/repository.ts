import "server-only";
import { FieldValue, Timestamp, type DocumentData, type DocumentSnapshot } from "firebase-admin/firestore";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { getRagEnv } from "@/lib/config/env";
import { AppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { sanitizeFileName, validatePdfMetadata, validatePdfSignature } from "@/lib/validation/pdf-file";
import type { DocumentRecord, DocumentStatus, ProcessingStage } from "@/types/domain";
import { assertDocumentOwner } from "@/lib/documents/ownership";

const DOCUMENTS_COLLECTION = "documents";

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return new Date(0).toISOString();
}

function mapDocument(snapshot: DocumentSnapshot<DocumentData>): DocumentRecord {
  const data = snapshot.data();
  if (!data) throw new AppError({ code: "DOCUMENT_NOT_FOUND", userMessage: "The document was not found.", statusCode: 404 });
  return {
    id: snapshot.id,
    userId: String(data.userId),
    originalFileName: String(data.originalFileName),
    storagePath: String(data.storagePath),
    mimeType: "application/pdf",
    fileSize: Number(data.fileSize),
    pageCount: Number(data.pageCount ?? 0),
    status: data.status as DocumentStatus,
    processingStage: data.processingStage as ProcessingStage,
    errorMessage: typeof data.errorMessage === "string" ? data.errorMessage : null,
    chunkCount: Number(data.chunkCount ?? 0),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function listUserDocuments(userId: string): Promise<DocumentRecord[]> {
  const snapshot = await firebaseAdmin.firestore().collection(DOCUMENTS_COLLECTION).where("userId", "==", userId).get();
  return snapshot.docs.map(mapDocument).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOwnedDocument(documentId: string, userId: string): Promise<DocumentRecord> {
  const snapshot = await firebaseAdmin.firestore().collection(DOCUMENTS_COLLECTION).doc(documentId).get();
  if (!snapshot.exists) throw new AppError({ code: "DOCUMENT_NOT_FOUND", userMessage: "The document was not found.", statusCode: 404 });
  assertDocumentOwner(snapshot.data()?.userId, userId);
  return mapDocument(snapshot);
}

export async function getOwnedReadyDocuments(documentIds: readonly string[], userId: string): Promise<DocumentRecord[]> {
  const documents = await Promise.all(documentIds.map((documentId) => getOwnedDocument(documentId, userId)));
  const unavailable = documents.find((document) => document.status !== "ready");
  if (unavailable) throw new AppError({ code: "DOCUMENT_NOT_READY", userMessage: `${unavailable.originalFileName} is not ready for chat.`, statusCode: 409 });
  return documents;
}

export async function updateDocumentProcessing(documentId: string, values: Partial<Pick<DocumentRecord, "status" | "processingStage" | "errorMessage" | "pageCount" | "chunkCount">>): Promise<void> {
  await firebaseAdmin.firestore().collection(DOCUMENTS_COLLECTION).doc(documentId).update({ ...values, updatedAt: FieldValue.serverTimestamp() });
}

export async function storeUploadedPdf(file: File, userId: string): Promise<DocumentRecord> {
  const startedAt = performance.now();
  const maxBytes = getRagEnv().MAX_UPLOAD_SIZE_MB * 1024 * 1024;
  validatePdfMetadata(file, maxBytes);
  const safeFileName = sanitizeFileName(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  validatePdfSignature(bytes, safeFileName);

  const documentRef = firebaseAdmin.firestore().collection(DOCUMENTS_COLLECTION).doc();
  const storagePath = `users/${userId}/documents/${documentRef.id}/${safeFileName}`;
  const initialRecord = {
    userId,
    originalFileName: safeFileName,
    storagePath,
    mimeType: "application/pdf",
    fileSize: file.size,
    pageCount: 0,
    status: "uploading",
    processingStage: "uploading",
    errorMessage: null,
    chunkCount: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  } as const;

  await documentRef.set(initialRecord);
  try {
    await firebaseAdmin.storage().bucket().file(storagePath).save(bytes, {
      contentType: "application/pdf",
      resumable: false,
      metadata: { cacheControl: "private, max-age=0, no-store", metadata: { userId, documentId: documentRef.id } },
      validation: "crc32c",
    });
    await documentRef.update({ status: "uploaded", processingStage: "uploaded", updatedAt: FieldValue.serverTimestamp() });
    const saved = await documentRef.get();
    logger.info("document_upload_completed", { documentId: documentRef.id, userId, fileSize: file.size, durationMs: Math.round(performance.now() - startedAt) });
    return mapDocument(saved);
  } catch (error) {
    await documentRef.update({ status: "failed", processingStage: "failed", errorMessage: "The PDF could not be stored.", updatedAt: FieldValue.serverTimestamp() }).catch(() => undefined);
    logger.error("document_upload_failed", { documentId: documentRef.id, userId, durationMs: Math.round(performance.now() - startedAt) });
    throw new AppError({ code: "STORAGE_UPLOAD_FAILED", userMessage: `Could not upload ${safeFileName}.`, statusCode: 502, cause: error, metadata: { documentId: documentRef.id } });
  }
}
