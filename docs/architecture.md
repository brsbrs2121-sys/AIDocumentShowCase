# Architecture

## System context

Archive AI is a modular Next.js application. UI and Route Handlers deploy together, while business logic and external provider clients are separated so ingestion can later move to a worker without rewriting the pipeline.

```mermaid
flowchart TB
    User[Authenticated user] --> UI[Next.js React UI]
    UI -->|Firebase ID token| API[Next.js Route Handlers]
    API --> Admin[Firebase Admin]
    Admin --> Auth[(Firebase Auth)]
    API --> DocService[Document services]
    API --> Retrieval[Retrieval service]
    API --> Chat[Grounded answer service]
    API --> Conv[Conversation service]
    DocService --> Storage[(Firebase Storage)]
    DocService --> Firestore[(Firestore)]
    DocService --> Embed[Embedding API]
    DocService --> Vector[(Qdrant)]
    Retrieval --> Embed
    Retrieval --> Vector
    Chat --> OpenRouter[OpenRouter]
    Conv --> Firestore
```

## Component responsibilities

| Area | Responsibility |
| --- | --- |
| `app/` | Pages and thin HTTP handlers; authentication, validation, and response translation |
| `components/` | Interactive auth, upload/document, and streamed chat experiences |
| `lib/documents/` | File validation, extraction, cleaning, chunking, orchestration, ownership, cleanup |
| `lib/ai/` | Provider-neutral embeddings, OpenRouter, retries, and grounded prompts |
| `lib/retrieval/` | Mandatory vector filters, payload validation, thresholding, deduplication |
| `lib/qdrant/` | Lazy client, collection/index checks, vector writes/deletes, payload mapping |
| `lib/firebase/` | Lazy browser and Admin SDK initialization |
| `lib/conversations/` | Conversation/message reads, writes, ownership, recursive deletion |
| `lib/config/` | Service-specific lazy Zod environment validation |
| `lib/errors/` | Safe structured errors and consistent JSON envelopes |
| `lib/logging/` | JSON operational events without private contents |
| `lib/rate-limit/` | Per-user fixed-window protection for expensive operations |

## Request boundaries

Protected browser requests carry `Authorization: Bearer <Firebase ID token>`. Route Handlers verify signature, expiry, and revocation through Firebase Admin. They do not trust client-supplied user IDs.

The document ingestion route calls a service independent of HTTP concepts. That service persists every stage, making future queue migration straightforward:

```mermaid
sequenceDiagram
    participant UI
    participant Route
    participant Processor
    participant Firebase
    participant Embedder
    participant Qdrant
    UI->>Route: POST /process + ID token
    Route->>Firebase: verify token + ownership
    Route->>Processor: processDocument(documentId, uid)
    Processor->>Firebase: download PDF / update stages
    Processor->>Embedder: batched chunks
    Processor->>Qdrant: validate collection / upsert points
    Processor->>Firebase: mark Ready
    Route-->>UI: document metadata
```

## Persistence model

- `users/{uid}`: email, display name, server-created timestamp.
- `documents/{documentId}`: owner, safe original filename, Storage path, file/page/chunk counts, status/stage, safe error, timestamps.
- `conversations/{conversationId}`: owner, immutable selected document IDs, title, timestamps.
- `conversations/{conversationId}/messages/{messageId}`: role, content, validated sources, timestamp.
- Storage: `users/{uid}/documents/{documentId}/{safeFileName}`.
- Qdrant payload: chunk/document/user identity, page/chunk index, text, token estimate, content hash, embedding model/dimension.

## Failure model

- Configuration is validated only when the corresponding service is invoked.
- Provider retries are bounded and limited to transient statuses/errors.
- Processing errors persist a safe failure state and stable code in logs.
- Reprocessing uses deterministic IDs and removes stale points after new upserts.
- Deletion runs vectors → Storage → metadata, allowing safe retries after partial failure.
- Unknown errors are converted to a generic browser-safe response; causes stay server-side.

## Scalability path

The first version deliberately uses synchronous ingestion for simplicity. At higher volume, the upload route should enqueue a document ID and return immediately. A worker can call the existing processing service, while Firestore continues to drive status polling. Shared Redis-based rate limiting should replace in-memory limits for multi-instance deployment.
