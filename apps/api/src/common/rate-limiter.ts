import { Injectable } from '@nestjs/common';
import { AppError } from './errors';

/**
 * Fixed-window counter held in memory. Adequate for a single API instance; move the
 * counters to Redis before running more than one instance.
 */
@Injectable()
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  hit(key: string, limit: number, windowMs = 60_000): void {
    const now = Date.now();
    if (this.windows.size > 50_000) this.sweep(now);
    const current = this.windows.get(key);
    if (!current || current.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    if (++current.count > limit) {
      throw new AppError(429, 'rate_limited', 'Too many requests. Try again shortly.');
    }
  }

  private sweep(now: number) {
    for (const [key, w] of this.windows) if (w.resetAt <= now) this.windows.delete(key);
  }
}
