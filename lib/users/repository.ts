import "server-only";
import type { DecodedIdToken } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { firebaseAdmin } from "@/lib/firebase/admin";

export async function ensureUserProfile(user: DecodedIdToken): Promise<void> {
  const ref = firebaseAdmin.firestore().collection("users").doc(user.uid);
  const profile = { id: user.uid, email: user.email ?? "", displayName: typeof user.name === "string" ? user.name : null };
  await firebaseAdmin.firestore().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (snapshot.exists) transaction.update(ref, profile);
    else transaction.create(ref, { ...profile, createdAt: FieldValue.serverTimestamp() });
  });
}
