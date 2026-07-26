# Phase 6 production-quality notes

## Deletion behavior

Document deletion is authenticated and ownership-checked before cleanup. It runs in this retry-safe order:

1. Delete Qdrant points filtered by both `userId` and `documentId` when chunks exist.
2. Delete the Firebase Storage object. A missing object is treated as already deleted.
3. Delete Firestore metadata last.

If a step fails, later steps do not run. The UI explains that retrying is safe. Conversation deletion uses Firestore recursive deletion so message subcollections are removed with their parent.

## Rate limiting

Chat, upload, and processing routes have configurable per-user fixed-window limits. HTTP 429 responses include `Retry-After`.

The limiter is in process and therefore protects one Next.js instance. Multi-instance or serverless production deployment should replace it with a shared store such as managed Redis without changing the route-level interface.

## Browser tests

Run Chromium smoke tests from the project folder:

```powershell
npm run test:e2e
```

The executed suite verifies the landing page's primary content/navigation and accessible login/sign-up controls. The complete authenticated upload → process → chat → delete flow still needs Firebase Emulator Suite plus mocked embedding/OpenRouter/Qdrant adapters, or a dedicated isolated test environment. It must not run against paid production providers in CI.

## Firebase security-rule verification

The checked-in rules deny browser writes and cross-user reads, while trusted server routes use Firebase Admin. Automated rules tests require Java and the Firebase Emulator Suite. Until that test harness is added, deploy rules to a non-production Firebase project and manually verify two separate test users cannot read one another's document, file, or conversation records.
