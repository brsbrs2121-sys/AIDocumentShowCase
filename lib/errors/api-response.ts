import { NextResponse } from "next/server";
import type { ApiResponse } from "@/types/api";
import { toAppError } from "./app-error";

export function successResponse<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data }, { status });
}

export function errorResponse(error: unknown): NextResponse<ApiResponse<never>> {
  const appError = toAppError(error);
  const retryAfter = appError.statusCode === 429 && typeof appError.metadata?.retryAfterSeconds === "number"
    ? String(appError.metadata.retryAfterSeconds)
    : undefined;
  return NextResponse.json(
    { success: false, error: { code: appError.code, message: appError.userMessage } },
    { status: appError.statusCode, headers: retryAfter ? { "Retry-After": retryAfter } : undefined },
  );
}
