import "server-only";
import { AppError } from "@/lib/errors/app-error";

export interface ExtractedPage { pageNumber: number; text: string }

function mapPdfError(error: unknown): AppError {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (name === "PasswordException" || message.includes("password")) {
    return new AppError({ code: "PDF_PASSWORD_PROTECTED", userMessage: "Password-protected PDFs are not supported.", statusCode: 422, cause: error });
  }
  return new AppError({ code: "PDF_EXTRACTION_FAILED", userMessage: "The PDF is corrupted or could not be read.", statusCode: 422, cause: error });
}

export async function extractPdfPages(bytes: Uint8Array): Promise<ExtractedPage[]> {
  try {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const loadingTask = getDocument({ data: bytes.slice(), useSystemFonts: true, verbosity: 0 });
    const pdf = await loadingTask.promise;
    const pages: ExtractedPage[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item) => {
        if (!("str" in item)) return "";
        return `${item.str}${"hasEOL" in item && item.hasEOL ? "\n" : " "}`;
      }).join("");
      pages.push({ pageNumber, text });
      page.cleanup();
    }
    await loadingTask.destroy();
    return pages;
  } catch (error) {
    throw mapPdfError(error);
  }
}
