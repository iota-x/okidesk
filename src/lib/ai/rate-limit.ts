// Per-user chat rate limit: max 30 user messages per rolling 10 minutes.
export const RATE_LIMIT = { max: 30, windowMs: 10 * 60 * 1000 } as const;

export const windowStart = (now: Date = new Date()) => new Date(now.getTime() - RATE_LIMIT.windowMs);
export const isRateLimited = (countInWindow: number) => countInWindow >= RATE_LIMIT.max;
export const RATE_LIMIT_MESSAGE = "You have sent a lot of messages in the last 10 minutes (the limit is 30). Wait a few minutes, then try again.";
