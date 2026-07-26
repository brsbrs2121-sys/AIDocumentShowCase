# Security model

## Trust boundaries

- Browser input, uploaded files, document text, provider output, and vector payloads are untrusted.
- Next.js server modules, Firebase Admin verification, checked ownership records, and validated environment configuration form the trusted application boundary.
- Firebase, Qdrant, embedding, and OpenRouter credentials are private server configuration.

## Authentication and authorization

Firebase Authentication issues browser ID tokens. Every sensitive Route Handler verifies the token through Firebase Admin with revocation checking. User identity always comes from the decoded token.

Document reads, processing, retries, deletion, selected-document chat, conversation reads, and conversation deletion verify ownership server-side. Non-owned IDs return a non-enumerating 404. Qdrant retrieval and deletion require both authenticated `userId` and document constraints.

Firestore and Storage rules permit a signed-in user to read only user-scoped records/objects and deny direct browser writes. Validated Admin routes perform writes. Admin bypasses rules, so server ownership checks are mandatory and tested separately.

## File safety

- PDF MIME, extension, size, non-empty content, safe name, and file signature are validated.
- User filenames never choose the Storage parent path.
- Storage paths include authenticated UID and server-generated document ID.
- Downloads remain private and use no-store metadata.
- PDF.js extraction runs server-side; password/corrupt/scanned cases fail explicitly.
- OCR and file execution are not attempted.

## RAG and prompt injection

Uploaded text may contain malicious instructions. The grounded system prompt states that documents are evidence only, cannot override system behavior, and cannot request secrets, prompt disclosure, configuration, or unrelated actions. Evidence is explicitly delimited and only retrieved text is included.

The server assigns `SOURCE_n` identifiers and maps only identifiers that existed in the supplied context. Model-invented document names/pages are never used as citations. Answers lacking valid citations are replaced by the unsupported response.

## Secrets and privacy

- `.env.local` is ignored; `.env.example` contains placeholders only.
- Private keys never use `NEXT_PUBLIC_`.
- Provider clients are marked server-only.
- API responses expose stable codes and safe messages, not causes/stacks.
- Structured logs contain identifiers, stages, counts, durations, and model names—not full PDFs, prompts, keys, tokens, or credentials.
- Automated tests mock provider APIs and never consume private documents or paid credits.

## Abuse and availability

Upload, processing, and chat endpoints have per-user fixed-window limits and return HTTP 429 with `Retry-After`. Provider calls use timeouts and bounded transient retries. This limiter is per instance and must move to a shared store for distributed deployments.

Synchronous processing is exposed to serverless timeout/memory limits. File-size limits reduce risk but do not replace a queue. A worker/queue is the planned production evolution.

## Deletion and retention

Document deletion is ordered: filtered vectors, Storage object, then metadata. Later steps stop when an earlier step fails, and operations are idempotent enough to retry. Conversation deletion recursively removes message subcollections.

There is no automatic retention policy. Organizations should define retention, backups, deletion SLAs, and audit requirements before storing regulated documents.

## Residual risks and required production checks

- Run Firebase Emulator security-rule tests and a two-user cross-access suite.
- Replace in-memory rate limiting for multi-instance deployments.
- Add queue-backed malware/content scanning if threat requirements demand it.
- Review provider data-retention agreements and regional processing terms.
- Rotate keys, apply least privilege, set budgets, and monitor unusual usage.
- Review current npm advisories and upstream patches before deployment.
- Run a credentialed upload→process→chat→delete test in an isolated environment.
- Validate Vercel body, memory, and duration limits for the chosen plan.
