# Grounded chat setup

Phase 5 requires the configured Firebase, embedding provider, and Qdrant services from earlier phases, plus OpenRouter. Never paste API keys into chat or commit `.env.local`.

## Configure OpenRouter

1. Open [OpenRouter](https://openrouter.ai/) and sign in.
2. Open **Keys** and create a server API key with an appropriate spending limit.
3. Put the key in `OPENROUTER_API_KEY` in `.env.local`.
4. Open the OpenRouter model catalog and choose a chat model that supports streaming.
5. Put its exact model identifier in `OPENROUTER_MODEL`.
6. Keep `OPENROUTER_BASE_URL=https://openrouter.ai/api/v1` unless OpenRouter documents a different API root.
7. Restart the development server after changing `.env.local`.

The API key remains in server-only code. The browser receives newline-delimited answer events, never provider credentials or the full internal prompt.

## Verify grounded chat

1. Start the application from the project directory:

   ```powershell
   npm run dev
   ```

2. Sign in and wait for at least one PDF to reach `Ready`.
3. Select one or more ready documents and choose **Chat with…**.
4. Ask a question whose answer appears clearly in a selected document.
5. Confirm retrieval and answering states appear, text streams progressively, and source cards show real document names, pages, excerpts, and scores.
6. Ask an unrelated question and confirm the application says it could not find enough information in the selected documents.
7. Start a new conversation and confirm the visible history clears.
8. In Firestore, confirm the conversation stores `userId`, selected document IDs, and user/assistant messages with validated source metadata.
9. Select only one document and ask about content exclusive to another document. Confirm it is not retrieved.

## Tuning retrieval

- `RETRIEVAL_TOP_K` controls the maximum distinct chunks supplied to the model.
- `RETRIEVAL_MIN_SCORE` rejects low-similarity evidence before an LLM call.
- Raising the threshold makes answers more conservative; lowering it can admit irrelevant evidence.
- When no chunk meets the threshold, OpenRouter is not called and the standard unsupported answer is persisted.

Automated tests validate filters, deduplication, injection-resistant prompt construction, citation allowlisting, and unsupported-answer behavior without paid calls.
