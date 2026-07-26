# Firebase setup for Phase 3

Do not paste credentials into chat or commit `.env.local`.

## 1. Create the Firebase resources

1. Open the [Firebase console](https://console.firebase.google.com/) and create or select a project.
2. Open **Build → Authentication → Get started → Sign-in method** and enable **Email/Password**.
3. Open **Build → Firestore Database**, create a database, and select the region closest to the application users.
4. Open **Build → Storage** and create the default Storage bucket in the same practical region.
5. Open **Project settings → General → Your apps**, add a Web app, and keep the displayed Firebase configuration available.
6. Open **Project settings → Service accounts → Firebase Admin SDK** and generate a new private key. Store the downloaded JSON securely and never commit it.

## 2. Configure local variables

From the project folder in PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Edit `.env.local` in VS Code:

- Map the Web app configuration values to the six `NEXT_PUBLIC_FIREBASE_*` variables.
- Copy `project_id`, `client_email`, and `private_key` from the Admin JSON to their matching `FIREBASE_ADMIN_*` variables.
- Put the Storage bucket name in `FIREBASE_STORAGE_BUCKET`.
- Keep `\n` sequences in `FIREBASE_ADMIN_PRIVATE_KEY`; the server converts them to real line breaks.
- Phase 3 does not require real Qdrant, OpenRouter, or embedding credentials.

## 3. Deploy security rules

Install and authenticate the Firebase CLI only if it is not already available:

```powershell
npx firebase-tools login
```

Select the correct Firebase project:

```powershell
npx firebase-tools use --add
```

Deploy the checked-in Firestore and Storage rules:

```powershell
npx firebase-tools deploy --only firestore:rules,storage
```

Server API routes use Firebase Admin and therefore bypass client rules. The rules intentionally allow a signed-in user to read only their own records/files and deny direct browser writes; uploads go through the validated server route.

## 4. Verify Phase 3

1. Restart the application with `npm run dev` after saving `.env.local`.
2. Open `http://localhost:3000/login`.
3. Create an email/password account.
4. Upload a small text-based PDF whose size is below the configured 20 MB limit.
5. Confirm the PDF is stored and automatic processing begins. With all later service credentials configured, it should progress to `Ready`; with only Firebase configured, processing will fail safely with a configuration message while the upload remains stored.
6. In Firebase Console, confirm a `users/{uid}` record, a `documents/{documentId}` record, and a Storage object below `users/{uid}/documents/{documentId}/` exist.
7. Upload a renamed text file or invalid PDF and confirm it is rejected.

Extraction, embeddings, and Qdrant indexing require the additional values described in `processing-setup.md`.
