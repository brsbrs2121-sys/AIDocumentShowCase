import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors/app-error";
import { assertDocumentOwner } from "@/lib/documents/ownership";

describe("document ownership", () => {
  it("allows the authenticated owner", () => {
    expect(() => assertDocumentOwner("user-a", "user-a")).not.toThrow();
  });

  it("returns a non-enumerating not-found error for another user", () => {
    try { assertDocumentOwner("user-b", "user-a"); throw new Error("Expected ownership check to fail"); }
    catch (error) { expect(error).toBeInstanceOf(AppError); expect(error).toMatchObject({ code: "DOCUMENT_NOT_FOUND", statusCode: 404 }); }
  });
});
