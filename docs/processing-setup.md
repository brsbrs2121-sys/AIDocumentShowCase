# Document processing setup

Phase 4 needs Firebase from the previous phase plus Qdrant Cloud and an OpenAI-compatible embedding provider. Never paste keys into chat or commit `.env.local`.

## Qdrant Cloud

1. Open [Qdrant Cloud](https://cloud.qdrant.io/) and create or select a cluster.
2. Open the cluster's connection details.
3. Copy the cluster URL into `QDRANT_URL` in `.env.local`.
4. Create an API key with access to that cluster and put it in `QDRANT_API_KEY`.
5. Keep `QDRANT_COLLECTION_NAME=document_chunks`, or choose a new unique collection name.

The application creates the collection and keyword payload indexes automatically. It never recreates an existing collection. If the configured embedding dimension differs from an existing collection, processing stops with migration guidance so vectors are not destroyed.

## Embedding provider

The implementation uses an OpenAI-compatible `/embeddings` endpoint.

1. Open the dashboard for the selected embedding provider and create a server API key.
2. Put the key in `EMBEDDING_API_KEY` in `.env.local`.
3. Set `EMBEDDING_BASE_URL` to the provider's API root, without `/embeddings` at the end.
4. Set `EMBEDDING_MODEL` to an embedding model available from that provider.
5. Set `EMBEDDING_DIMENSION` to the exact output dimension requested from that model.
6. Confirm `EMBEDDING_MAX_INPUT_CHARS`, batching, chunk-size, and overlap defaults in `.env.example` before processing unusually large documents.

Changing the embedding model or dimension after documents are indexed requires a new Qdrant collection or a controlled migration. Do not point a new dimension at the existing collection.

## Verification

1. Restart the development server after changing `.env.local`:

   ```powershell
   npm run dev
   ```

2. Sign in and upload a small text-based PDF.
3. Observe the stages: Extracting text, Chunking, Creating embeddings, Indexing, Ready.
4. Confirm page and chunk counts appear in the dashboard.
5. In Qdrant Cloud, confirm points exist with `userId`, `documentId`, `documentName`, `pageNumber`, `chunkIndex`, `text`, and `contentHash` payload fields.
6. Retry a deliberately failed document after correcting its configuration.
7. Upload a scanned image-only PDF and confirm it fails with the OCR-not-supported explanation.

Automated tests mock embedding calls and do not consume provider credits.
