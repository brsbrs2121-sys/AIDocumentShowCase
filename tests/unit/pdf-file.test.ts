import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors/app-error";
import { sanitizeFileName, validatePdfMetadata, validatePdfSignature } from "@/lib/validation/pdf-file";

function expectCode(action: () => void, code: string): void {
  try { action(); throw new Error("Expected validation to fail"); }
  catch (error) { expect(error).toBeInstanceOf(AppError); expect((error as AppError).code).toBe(code); }
}

describe("PDF file validation", () => {
  it("accepts valid metadata and PDF signature", () => {
    const file = { name: "report.pdf", type: "application/pdf", size: 500 };
    expect(() => validatePdfMetadata(file, 1_000)).not.toThrow();
    expect(() => validatePdfSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), file.name)).not.toThrow();
  });

  it("rejects empty and oversized files", () => {
    expectCode(() => validatePdfMetadata({ name: "empty.pdf", type: "application/pdf", size: 0 }, 100), "EMPTY_FILE");
    expectCode(() => validatePdfMetadata({ name: "large.pdf", type: "application/pdf", size: 101 }, 100), "FILE_TOO_LARGE");
  });

  it("requires both PDF MIME type and extension", () => {
    expectCode(() => validatePdfMetadata({ name: "fake.pdf", type: "text/plain", size: 10 }, 100), "INVALID_MIME_TYPE");
    expectCode(() => validatePdfMetadata({ name: "fake.txt", type: "application/pdf", size: 10 }, 100), "INVALID_FILE_EXTENSION");
  });

  it("rejects content without a PDF header", () => {
    expectCode(() => validatePdfSignature(new Uint8Array([1, 2, 3, 4, 5]), "fake.pdf"), "INVALID_PDF_SIGNATURE");
  });

  it("sanitizes unsafe names without losing the PDF extension", () => {
    expect(sanitizeFileName("  quarterly:report?.pdf  ")).toBe("quarterly-report-.pdf");
    expect(sanitizeFileName("\u0000")).toBe("document.pdf");
  });
});
