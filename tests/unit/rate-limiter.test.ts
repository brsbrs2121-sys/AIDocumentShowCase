import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter } from "@/lib/rate-limit/limiter";
import { AppError } from "@/lib/errors/app-error";

describe("FixedWindowRateLimiter", () => {
  it("rejects requests over the limit and reports retry timing", () => {
    let now = 1_000;
    const limiter = new FixedWindowRateLimiter(() => now);
    limiter.consume("chat:user-a", 2, 60_000);
    limiter.consume("chat:user-a", 2, 60_000);
    try { limiter.consume("chat:user-a", 2, 60_000); throw new Error("Expected rate limit"); }
    catch (error) { expect(error).toBeInstanceOf(AppError); expect(error).toMatchObject({ code: "RATE_LIMITED", statusCode: 429, metadata: { retryAfterSeconds: 60 } }); }
    now += 60_000;
    expect(() => limiter.consume("chat:user-a", 2, 60_000)).not.toThrow();
  });

  it("isolates users and operation scopes", () => {
    const limiter = new FixedWindowRateLimiter(() => 0);
    limiter.consume("chat:user-a", 1, 60_000);
    expect(() => limiter.consume("chat:user-b", 1, 60_000)).not.toThrow();
    expect(() => limiter.consume("upload:user-a", 1, 60_000)).not.toThrow();
  });
});
