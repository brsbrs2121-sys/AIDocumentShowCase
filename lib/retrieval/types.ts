export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  userId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  contentHash: string;
  score: number;
}
