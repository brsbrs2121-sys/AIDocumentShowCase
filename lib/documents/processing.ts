import "server-only";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { getEmbeddingEnv, getRagEnv } from "@/lib/config/env";
import { AppError, toAppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";
import { OpenAICompatibleEmbeddingProvider } from "@/lib/ai/embeddings/openai-compatible";
import { createEmbeddings } from "@/lib/ai/embeddings/batch";
import { indexChunks } from "@/lib/qdrant/indexing";
import { extractPdfPages } from "./pdf-extraction";
import { cleanPageText } from "./text-cleaning";
import { splitDocumentIntoChunks } from "./chunking";
import { getOwnedDocument, updateDocumentProcessing } from "./repository";
import type { DocumentRecord } from "@/types/domain";

const MINIMUM_EXTRACTED_CHARACTERS = 20;

export async function processDocument(documentId: string, userId: string): Promise<DocumentRecord> {
  const startedAt = performance.now();
  const document = await getOwnedDocument(documentId, userId);
  if (document.status === "processing") throw new AppError({ code: "DOCUMENT_ALREADY_PROCESSING", userMessage: "This document is already being processed.", statusCode: 409 });
  try {
    await updateDocumentProcessing(documentId, { status: "processing", processingStage: "extracting", errorMessage: null });
    const extractionStartedAt = performance.now();
    const [buffer] = await firebaseAdmin.storage().bucket().file(document.storagePath).download();
    const extractedPages = await extractPdfPages(new Uint8Array(buffer));
    const pages = extractedPages.map((page) => ({ ...page, text: cleanPageText(page.text) }));
    const characterCount = pages.reduce((sum, page) => sum + page.text.replace(/\s/g, "").length, 0);
    logger.info("document_extraction_completed", { documentId, userId, pageCount: pages.length, durationMs: Math.round(performance.now() - extractionStartedAt) });
    if (characterCount < MINIMUM_EXTRACTED_CHARACTERS) {
      throw new AppError({ code: "PDF_OCR_REQUIRED", userMessage: "Very little selectable text was found. This PDF may be scanned; OCR is not supported yet.", statusCode: 422, metadata: { characterCount } });
    }

    await updateDocumentProcessing(documentId, { processingStage: "chunking", pageCount: pages.length });
    const rag = getRagEnv();
    const embedding = getEmbeddingEnv();
    const chunks = await splitDocumentIntoChunks(pages, {
      documentId, documentName: document.originalFileName, userId,
      chunkSizeTokens: rag.CHUNK_SIZE_TOKENS, chunkOverlapTokens: rag.CHUNK_OVERLAP_TOKENS,
      embeddingModel: embedding.EMBEDDING_MODEL, embeddingDimension: embedding.EMBEDDING_DIMENSION,
    });
    if (chunks.length === 0) throw new AppError({ code: "PDF_EMPTY_TEXT", userMessage: "No searchable text was found in the PDF.", statusCode: 422 });
    logger.info("document_chunking_completed", { documentId, userId, chunkCount: chunks.length, pageCount: pages.length });

    await updateDocumentProcessing(documentId, { processingStage: "embedding", chunkCount: chunks.length });
    const embeddingStartedAt = performance.now();
    const embeddedChunks = await createEmbeddings(chunks, new OpenAICompatibleEmbeddingProvider(), rag.EMBEDDING_BATCH_SIZE);
    logger.info("document_embedding_completed", { documentId, userId, chunkCount: chunks.length, model: embedding.EMBEDDING_MODEL, durationMs: Math.round(performance.now() - embeddingStartedAt) });

    await updateDocumentProcessing(documentId, { processingStage: "indexing" });
    const indexingStartedAt = performance.now();
    await indexChunks(embeddedChunks, userId, documentId);
    logger.info("document_indexing_completed", { documentId, userId, chunkCount: chunks.length, durationMs: Math.round(performance.now() - indexingStartedAt) });
    await updateDocumentProcessing(documentId, { status: "ready", processingStage: "complete", errorMessage: null, pageCount: pages.length, chunkCount: chunks.length });
    logger.info("document_processing_completed", { documentId, userId, pageCount: pages.length, chunkCount: chunks.length, durationMs: Math.round(performance.now() - startedAt) });
    return getOwnedDocument(documentId, userId);
  } catch (error) {
    const appError = toAppError(error);
    await updateDocumentProcessing(documentId, { status: "failed", processingStage: "failed", errorMessage: appError.userMessage }).catch(() => undefined);
    logger.error("document_processing_failed", { documentId, userId, errorCode: appError.code, durationMs: Math.round(performance.now() - startedAt) });
    throw appError;
  }
}
