import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getPublicEnv } from "@/lib/config/public-env";

function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  return initializeApp(getPublicEnv());
}

export const firebaseClient = {
  auth: () => getAuth(getFirebaseApp()),
  firestore: () => getFirestore(getFirebaseApp()),
  storage: () => getStorage(getFirebaseApp()),
};
