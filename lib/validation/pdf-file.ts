import { AppError } from "@/lib/errors/app-error";

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

export function sanitizeFileName(fileName: string): string {
  const normalized = fileName.normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim();
  const limited = normalized.slice(0, 180);
  return /[\p{L}\p{N}]/u.test(limited) ? limited : "document.pdf";
}

export function validatePdfMetadata(file: Pick<File, "name" | "type" | "size">, maxBytes: number): void {
  if (file.size === 0) throw new AppError({ code: "EMPTY_FILE", userMessage: `${file.name} is empty.`, statusCode: 400 });
  if (file.size > maxBytes) throw new AppError({ code: "FILE_TOO_LARGE", userMessage: `${file.name} exceeds the upload size limit.`, statusCode: 413 });
  if (file.type.toLowerCase() !== "application/pdf") throw new AppError({ code: "INVALID_MIME_TYPE", userMessage: `${file.name} is not identified as a PDF.`, statusCode: 400 });
  if (!file.name.toLowerCase().endsWith(".pdf")) throw new AppError({ code: "INVALID_FILE_EXTENSION", userMessage: `${file.name} must use the .pdf extension.`, statusCode: 400 });
}

export function validatePdfSignature(bytes: Uint8Array, fileName: string): void {
  const valid = PDF_SIGNATURE.every((value, index) => bytes[index] === value);
  if (!valid) throw new AppError({ code: "INVALID_PDF_SIGNATURE", userMessage: `${fileName} does not contain a valid PDF header.`, statusCode: 400 });
}
