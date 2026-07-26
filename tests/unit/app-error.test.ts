import { describe, expect, it } from "vitest";
import { AppError, toAppError } from "@/lib/errors/app-error";

describe("AppError", () => {
  it("preserves safe structured errors", () => {
    const error = new AppError({ code: "INVALID_INPUT", userMessage: "Check the request.", statusCode: 400 });
    expect(toAppError(error)).toBe(error);
    expect(error).toMatchObject({ code: "INVALID_INPUT", statusCode: 400, userMessage: "Check the request." });
  });

  it("maps unknown failures without exposing their message", () => {
    const result = toAppError(new Error("private provider detail"));
    expect(result.userMessage).toBe("The request could not be completed.");
    expect(result.code).toBe("INTERNAL_ERROR");
  });
});
