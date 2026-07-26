import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getFirebaseAdminEnv } from "@/lib/config/env";

function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const env = getFirebaseAdminEnv();
  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
  });
}

export const firebaseAdmin = {
  auth: () => getAuth(getAdminApp()),
  firestore: () => getFirestore(getAdminApp()),
  storage: () => getStorage(getAdminApp()),
};
