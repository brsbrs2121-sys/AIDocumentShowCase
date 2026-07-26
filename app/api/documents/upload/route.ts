import { errorResponse, successResponse } from "@/lib/errors/api-response";
import { verifyRequest } from "@/lib/auth/verify-request";
import { storeUploadedPdf } from "@/lib/documents/repository";
import { AppError } from "@/lib/errors/app-error";
import { ensureUserProfile } from "@/lib/users/repository";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";
import { getRagEnv } from "@/lib/config/env";

export const runtime = "nodejs";
const MAX_FILES_PER_REQUEST = 10;

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await verifyRequest(request);
    enforceRateLimit("upload", user.uid, getRagEnv().UPLOAD_RATE_LIMIT_PER_MINUTE);
    await ensureUserProfile(user);
    const formData = await request.formData().catch((error: unknown) => {
      throw new AppError({ code: "INVALID_MULTIPART_BODY", userMessage: "The upload request could not be read.", statusCode: 400, cause: error });
    });
    const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File);
    if (files.length === 0) throw new AppError({ code: "FILES_REQUIRED", userMessage: "Choose at least one PDF to upload.", statusCode: 400 });
    if (files.length > MAX_FILES_PER_REQUEST) throw new AppError({ code: "TOO_MANY_FILES", userMessage: `Upload no more than ${MAX_FILES_PER_REQUEST} PDFs at once.`, statusCode: 400 });
    const documents = [];
    for (const file of files) documents.push(await storeUploadedPdf(file, user.uid));
    return successResponse(documents, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
