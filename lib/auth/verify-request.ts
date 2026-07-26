import "server-only";
import type { DecodedIdToken } from "firebase-admin/auth";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";
import { extractBearerToken } from "@/lib/auth/bearer-token";

export async function verifyRequest(request: Request): Promise<DecodedIdToken> {
  const token = extractBearerToken(request.headers.get("authorization"));
  try {
    return await firebaseAdmin.auth().verifyIdToken(token, true);
  } catch (error) {
    throw new AppError({ code: "AUTH_TOKEN_INVALID", userMessage: "Your session has expired. Please sign in again.", statusCode: 401, cause: error });
  }
}
