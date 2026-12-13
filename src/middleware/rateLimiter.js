/**
 * AIRAWARE Layer 06 API Gateway Middleware — Sliding-Window Rate Limiter
 */

function createRateLimiter({ windowMs = 60000, maxRequests = 120 } = {}) {
  const buckets = new Map();

  return function rateLimiter(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const windowStart = now - windowMs;

    let timestamps = buckets.get(ip) || [];
    timestamps = timestamps.filter((t) => t > windowStart);
    timestamps.push(now);
    buckets.set(ip, timestamps);

    // Prevent unbounded memory growth
    if (buckets.size > 1000) {
      const oldestKey = buckets.keys().next().value;
      buckets.delete(oldestKey);
    }

    const remaining = Math.max(0, maxRequests - timestamps.length);
    const resetSec = Math.ceil((timestamps[0] + windowMs - now) / 1000);

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.max(1, resetSec)));

    if (timestamps.length > maxRequests) {
      return res.status(429).json({
        error: "Rate limit exceeded",
        retryAfterSeconds: Math.max(1, resetSec)
      });
    }

    next();
  };
}

module.exports = { createRateLimiter };
