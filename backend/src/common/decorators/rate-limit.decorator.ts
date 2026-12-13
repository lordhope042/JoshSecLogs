/**
 * Per-route rate limiting.
 *
 * The global RateLimitGuard already applies a default budget to every request.
 * This decorator lets a controller override that budget for a single handler:
 *
 *     @UseGuards(RateLimitGuard)
 *     @RateLimit(60, 60_000)   // 60 requests per minute
 *
 * @param limit    requests allowed inside the window
 * @param windowMs window length in milliseconds
 */
import { SetMetadata } from '@nestjs/common';
export const RateLimit = (limit: number, windowMs: number) =>
  SetMetadata('security:rate-limit', { limit, windowMs });
