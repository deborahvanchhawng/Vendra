/**
 * Small in-memory rate limiter. No extra dependency.
 * Each IP gets its own counter inside a fixed time window.
 */
const buckets = new Map();

export function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, keyPrefix = '' } = {}) {
  return (req, res, next) => {
    const now = Date.now();

    // Keep the map small on a long-running server.
    // Keep the map small on a long-running server. Evict expired buckets only:
    // clearing the whole map would hand every attacker a free reset.
    if (buckets.size > 10000) {
      for (const [bucketKey, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    const key = `${keyPrefix}:${req.ip}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: `Too many attempts. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
      });
    }

    return next();
  };
}
