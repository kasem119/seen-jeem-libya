const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Strict Origin verification for all mutating /api/admin/* endpoints
 * (defense-in-depth alongside SameSite=Strict session cookies).
 */
export function verifyCsrfOrigin(request: Request): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return true;
  }
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  try {
    const requestOrigin = new URL(request.url).origin;
    return origin === requestOrigin;
  } catch {
    return false;
  }
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const loginBuckets = new Map<string, RateLimitBucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_TRACKED_KEYS = 5_000;

export function checkLoginRateLimit(key: string, now = Date.now()): boolean {
  const existing = loginBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    if (loginBuckets.size >= MAX_TRACKED_KEYS) {
      for (const [k, bucket] of loginBuckets) {
        if (now > bucket.resetAt) {
          loginBuckets.delete(k);
        }
      }
      if (loginBuckets.size >= MAX_TRACKED_KEYS) {
        const oldestKey = loginBuckets.keys().next().value;
        if (oldestKey !== undefined) {
          loginBuckets.delete(oldestKey);
        }
      }
    }
    loginBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (existing.count >= MAX_ATTEMPTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

export function resetLoginRateLimit(key: string): void {
  loginBuckets.delete(key);
}
