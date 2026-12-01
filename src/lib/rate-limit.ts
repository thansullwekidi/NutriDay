interface Bucket {
  timestamps: number[];
}

const globalRateLimit = globalThis as unknown as {
  __nutridayRateLimit?: Map<string, Bucket>;
};

if (!globalRateLimit.__nutridayRateLimit) {
  globalRateLimit.__nutridayRateLimit = new Map();
}

const store = globalRateLimit.__nutridayRateLimit;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  store.set(key, bucket);

  if (bucket.timestamps.length >= maxAttempts) {
    const oldest = bucket.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function recordRateLimitHit(key: string, windowMs: number): void {
  const now = Date.now();
  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  bucket.timestamps.push(now);
  store.set(key, bucket);
}

export function clearRateLimit(key: string): void {
  store.delete(key);
}

export function resetAllRateLimits(): void {
  store.clear();
}

// PRD 3.2 limits
export const LOGIN_MAX_FAILS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export const FORGOT_PW_MAX_REQUESTS = 3;
export const FORGOT_PW_WINDOW_MS = 60 * 60 * 1000; // 1 hour
