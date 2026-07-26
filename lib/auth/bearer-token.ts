import { AppError } from "@/lib/errors/app-error";

export function extractBearerToken(authorization: string | null): string {
  if (!authorization?.startsWith("Bearer ")) {
    throw new AppError({ code: "AUTH_REQUIRED", userMessage: "Please sign in to continue.", statusCode: 401 });
  }
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) throw new AppError({ code: "AUTH_REQUIRED", userMessage: "Please sign in to continue.", statusCode: 401 });
  return token;
}
