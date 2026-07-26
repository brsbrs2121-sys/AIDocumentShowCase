import { AppError } from "@/lib/errors/app-error";

interface Entry { count: number; resetAt: number }
type Clock = () => number;

export class FixedWindowRateLimiter {
  private readonly entries = new Map<string, Entry>();
  constructor(private readonly clock: Clock = Date.now) {}

  consume(key: string, limit: number, windowMs: number): void {
    const now = this.clock();
    const existing = this.entries.get(key);
    const entry = !existing || existing.resetAt <= now ? { count: 0, resetAt: now + windowMs } : existing;
    entry.count += 1;
    this.entries.set(key, entry);
    if (entry.count > limit) {
      throw new AppError({ code: "RATE_LIMITED", userMessage: "Too many requests. Please wait and try again.", statusCode: 429, metadata: { retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) } });
    }
  }
}

const limiter = new FixedWindowRateLimiter();

export function enforceRateLimit(scope: string, userId: string, limit: number): void {
  limiter.consume(`${scope}:${userId}`, limit, 60_000);
}
