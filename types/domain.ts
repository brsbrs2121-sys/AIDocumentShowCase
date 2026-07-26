export type ISODateString = string;

export type DocumentStatus = "uploading" | "uploaded" | "processing" | "ready" | "failed";
export type ProcessingStage = "uploading" | "uploaded" | "extracting" | "chunking" | "embedding" | "indexing" | "complete" | "failed";

export interface User {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: ISODateString;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  originalFileName: string;
  storagePath: string;
  mimeType: "application/pdf";
  fileSize: number;
  pageCount: number;
  status: DocumentStatus;
  processingStage: ProcessingStage;
  errorMessage: string | null;
  chunkCount: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface DocumentChunk {
  chunkId: string;
  documentId: string;
  userId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  tokenEstimate: number;
  contentHash: string;
  embeddingModel: string;
  embeddingDimension: number;
}

export interface CitationSource {
  sourceId: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  excerpt: string;
  retrievalScore?: number;
}

export interface Conversation {
  id: string;
  userId: string;
  selectedDocumentIds: string[];
  title: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  sources: CitationSource[];
  createdAt: ISODateString;
}
