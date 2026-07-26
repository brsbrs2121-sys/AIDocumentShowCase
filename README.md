# Archive AI — AI Document Assistant

An AI-powered document intelligence platform that processes PDFs into searchable semantic chunks and generates grounded answers with page-level citations using a production-style Retrieval-Augmented Generation (RAG) pipeline.

Archive AI is a portfolio-quality full-stack GenAI application built with Next.js, Firebase, Qdrant, an OpenAI-compatible embedding provider, and OpenRouter. It implements real extraction, embeddings, filtered vector search, grounded generation, streaming, citations, authorization, cleanup, tests, and observability—there are no hardcoded answers or fake retrieval results.

## Main features

- Email/password authentication with server-side Firebase ID-token verification.
- Drag-and-drop upload for up to ten PDFs per request with a configurable 20 MB per-file default.
- MIME, extension, emptiness, size, filename, and `%PDF-` signature validation.
- Page-aware PDF.js text extraction and explicit scanned/password-protected PDF errors.
- Recursive, page-local chunks with overlap, content hashes, stable point IDs, and complete metadata.
- Batched OpenAI-compatible embeddings with input validation, timeouts, retries, and rate-limit handling.
- Automatic Qdrant collection validation, cosine vectors, payload indexes, deterministic upserts, and stale-vector cleanup.
- Retrieval filtered by authenticated user and selected document IDs, with score thresholds and duplicate removal.
- Prompt-injection-resistant context and streamed OpenRouter answers.
- Server-validated document/page citations. Uncited provider answers are replaced with the unsupported response.
- Firestore conversation/message persistence and protected reads/deletion.
- Retry-safe PDF, vector, metadata, and conversation cleanup.
- Responsive loading, empty, error, processing, source, and confirmation states.
- Structured operational logging and configurable per-user rate limits.
- Vitest unit/integration coverage, real PDF extraction fixture, and Playwright Chromium smoke tests.
- Development-only RAG evaluation runner that never runs as part of normal automated tests.

## How RAG works here

RAG separates evidence retrieval from answer generation. Archive AI does not send an entire PDF to a model. It extracts and embeds page-aware chunks, embeds the user's question, retrieves only the best matching chunks from selected documents, and asks the model to answer only from that supplied context.

```mermaid
flowchart LR
    PDF[PDF upload] --> Extract[Page extraction]
    Extract --> Clean[Text cleaning]
    Clean --> Chunk[Page-local chunks]
    Chunk --> Embed[Embedding batches]
    Embed --> Q[(Qdrant)]
    Question[User question] --> QEmbed[Question embedding]
    QEmbed --> Search[User + document filtered search]
    Q --> Search
    Search --> Context[Untrusted evidence context]
    Context --> LLM[OpenRouter]
    LLM --> Map[Server citation mapping]
    Map --> UI[Streamed answer + page sources]
```

## Technology stack

- Next.js 16 App Router, React 19, strict TypeScript
- Tailwind CSS 4 and shadcn/ui-compatible primitives
- Firebase Authentication, Firestore, Storage, and Admin SDK
- PDF.js and LangChain recursive text splitters
- OpenAI-compatible embedding endpoint
- Qdrant Cloud vector database
- OpenRouter chat completions with streaming
- Zod runtime validation
- Vitest and Playwright
- Vercel-oriented deployment

## Architecture

```mermaid
flowchart TB
    Browser[Next.js UI] -->|Firebase ID token| Routes[App Router API handlers]
    Routes --> Auth[Firebase Admin auth]
    Routes --> Documents[Document services]
    Routes --> Retrieval[Retrieval service]
    Routes --> Conversations[Conversation service]
    Documents --> Storage[(Firebase Storage)]
    Documents --> Firestore[(Firestore)]
    Documents --> Embeddings[Embedding provider]
    Documents --> Qdrant[(Qdrant Cloud)]
    Retrieval --> Embeddings
    Retrieval --> Qdrant
    Retrieval --> Prompt[Grounded prompt builder]
    Prompt --> OpenRouter[OpenRouter]
    Conversations --> Firestore
    OpenRouter -->|NDJSON stream| Browser
```

Detailed design: [architecture](docs/architecture.md), [RAG pipeline](docs/rag-pipeline.md), and [security](docs/security.md).

## Repository structure

```text
app/                 Pages and protected Route Handlers
components/          Auth, document, chat, layout, and UI components
lib/ai/              Embedding, OpenRouter, HTTP, and prompt services
lib/auth/            Bearer-token parsing and Firebase verification
lib/documents/       Validation, extraction, chunking, processing, deletion
lib/retrieval/       Filtered search and duplicate removal
lib/qdrant/           Client, collection/index, and point mapping
lib/firebase/         Lazy browser and Admin SDK clients
lib/conversations/    Conversation/message persistence
lib/config/           Lazy Zod environment validation
lib/errors/           Structured application errors and API envelopes
lib/logging/          Structured safe server logging
lib/rate-limit/       Per-instance user rate limiting
tests/                Unit, integration, and Playwright tests
scripts/              Development RAG evaluation runner and example case
docs/                 Setup, architecture, pipeline, security, deployment notes
```

## Local installation

Prerequisites:

- Node.js 22 or newer
- npm
- Firebase project
- Qdrant Cloud cluster
- OpenAI-compatible embedding provider
- OpenRouter account

From the project folder in PowerShell:

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Fill `.env.local` with your own values. Never commit it or paste secrets into chat.

## Environment variables

| Group | Variables |
| --- | --- |
| Firebase browser | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` |
| Firebase Admin | `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET` |
| Qdrant | `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION_NAME` |
| OpenRouter | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL` |
| Embeddings | `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_BASE_URL`, `EMBEDDING_DIMENSION`, `EMBEDDING_MAX_INPUT_CHARS` |
| RAG | `MAX_UPLOAD_SIZE_MB`, `CHUNK_SIZE_TOKENS`, `CHUNK_OVERLAP_TOKENS`, `EMBEDDING_BATCH_SIZE`, `RETRIEVAL_TOP_K`, `RETRIEVAL_MIN_SCORE` |
| Rate limits | `CHAT_RATE_LIMIT_PER_MINUTE`, `UPLOAD_RATE_LIMIT_PER_MINUTE`, `PROCESS_RATE_LIMIT_PER_MINUTE` |

Private variables never use `NEXT_PUBLIC_`. Configuration is validated lazily per service so public pages and builds do not require live credentials.

## Service setup

Follow these guides in order:

1. [Firebase Authentication, Firestore, Storage, Admin credentials, and rules](docs/firebase-setup.md)
2. [Qdrant and embedding provider](docs/processing-setup.md)
3. [OpenRouter and grounded-chat verification](docs/chat-setup.md)
4. [Production-quality behavior and test limitations](docs/production-quality.md)

## Running the application

From the project folder:

```powershell
npm run dev
```

Open `http://localhost:3000`. After environment changes, restart the server.

## Running checks

Run commands individually from the project root:

```powershell
npm run lint
```

```powershell
npm run type-check
```

```powershell
npm test
```

```powershell
npm run test:e2e
```

```powershell
npm run build
```

Tests mock external APIs and do not consume model or embedding credits. Playwright's installed Chromium runtime is required for `test:e2e`.

## RAG evaluation

Copy the example case and replace its user/document IDs with a Firebase user and already-ready documents:

```powershell
Copy-Item scripts/eval-cases.example.json scripts/eval-cases.local.json
```

Run the live developer evaluation:

```powershell
npm run rag:evaluate -- scripts/eval-cases.local.json
```

The JSON report includes retrieved chunks and scores, expected-page hits, expected answer-term matches, generated answer, validated citations, selected model, and retrieval/LLM/total latency. This command uses configured live services and may incur provider charges; it is never part of automated tests.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/me` | Verify identity and synchronize profile |
| `GET` | `/api/documents` | List only the authenticated user's documents |
| `POST` | `/api/documents/upload` | Validate and store PDFs |
| `GET/DELETE` | `/api/documents/[documentId]` | Read or fully delete an owned document |
| `POST` | `/api/documents/[documentId]/process` | Run the ingestion pipeline |
| `POST` | `/api/documents/[documentId]/retry` | Retry failed ingestion |
| `POST` | `/api/chat` | Retrieve evidence and stream a grounded answer |
| `GET` | `/api/conversations` | List owned conversations |
| `GET/DELETE` | `/api/conversations/[conversationId]` | Read or recursively delete an owned conversation |

All sensitive routes verify a Firebase ID token server-side.

## Deployment to Vercel

1. Push the repository to a private or public Git provider without `.env.local`.
2. Import it into Vercel as a Next.js project.
3. Add every required variable from `.env.example` in **Project Settings → Environment Variables** for the correct environments.
4. Use production Firebase Web configuration and Admin credentials.
5. Deploy `firestore.rules` and `storage.rules` to the production Firebase project separately.
6. Allow the Vercel deployment to reach Qdrant, OpenRouter, and the embedding endpoint.
7. Run a small real PDF smoke test after deployment.

The processing route declares a longer maximum duration, but actual limits depend on the Vercel plan and runtime. Serverless request bodies, memory, and execution duration make synchronous large-PDF ingestion unsuitable for scale. A production evolution should move processing behind a queue/worker while reusing `lib/documents/processing.ts`.

Deployment has been prepared and documented but has not been performed or verified from this workspace.

## Security considerations

- Documents, conversations, Storage paths, and vector queries are user-scoped.
- Selected documents are ownership-checked and must be `Ready` before retrieval.
- Qdrant filters always include user and selected-document constraints; returned payload ownership is revalidated.
- Client writes to Firestore/Storage are denied; validated server routes use Firebase Admin.
- PDF content is untrusted evidence and cannot override system instructions.
- Citations are allowlisted against retrieved context; unknown IDs are ignored.
- Answers without valid citations are replaced with the unsupported response.
- Logs omit keys, tokens, full documents, and private prompts.
- Cleanup is ordered and retry-safe across Qdrant, Storage, and Firestore.
- Current rate limiting is per instance; distributed deployments need a shared limiter.

See [security.md](docs/security.md) for the threat model and residual risks.

## Known limitations

- OCR is not implemented; scanned/image-only PDFs return a useful unsupported status.
- Processing is synchronous and can exceed serverless limits for large documents.
- Full Firebase Emulator security-rule and authenticated upload→chat→delete E2E suites are not yet implemented.
- Conversation history is persisted and available through APIs, but there is no history sidebar.
- The rate limiter is not distributed.
- Live service and Vercel deployment verification require the user's credentials/infrastructure.
- npm currently reports upstream transitive advisories whose automated forced remediation proposes unsafe major downgrades; see the final project status and review upstream releases before deployment.

## Future improvements

- Queue-backed ingestion with resumable jobs and cancellation.
- OCR pipeline for scanned PDFs.
- Conversation browser, rename, and search.
- Distributed rate limiting and abuse analytics.
- Firebase Emulator rules tests and mocked full browser workflow.
- Hybrid dense/sparse retrieval, reranking, and evaluation dashboards.
- Embedding-model collection migrations and zero-downtime reindexing.
- Administratively configurable retention and audit logs.

## Project status

The codebase passes lint, strict type-check, 33 Vitest tests, 2 Playwright Chromium tests, and a Next.js production build in the local workspace. Live cloud-provider and deployment acceptance tests remain credential-dependent and are not claimed as complete.
