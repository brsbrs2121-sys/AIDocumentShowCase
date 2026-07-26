import { describe, expect, it } from "vitest";
import { extractBearerToken } from "@/lib/auth/bearer-token";
import { AppError } from "@/lib/errors/app-error";

describe("bearer authentication", () => {
  it("extracts a valid bearer token", () => {
    expect(extractBearerToken("Bearer token-value")).toBe("token-value");
  });

  it.each([null, "", "Basic abc", "Bearer   "])("rejects a missing or malformed header", (header) => {
    try { extractBearerToken(header); throw new Error("Expected authentication to fail"); }
    catch (error) { expect(error).toBeInstanceOf(AppError); expect(error).toMatchObject({ code: "AUTH_REQUIRED", statusCode: 401 }); }
  });
});
