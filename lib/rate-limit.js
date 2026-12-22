// In-memory and per instance: serverless instances do not share counters, so
// this is a brake on abuse, not an exact quota.
class RateLimiter {
  constructor({ max, windowMs }) {
    this.max = max;
    this.windowMs = windowMs;
    this.hits = new Map();
  }

  allow(key, now = Date.now()) {
    const recent = (this.hits.get(key) || []).filter(at => now - at < this.windowMs);
    const allowed = recent.length < this.max;
    if (allowed) recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.prune(now);
    return allowed;
  }

  prune(now) {
    for (const [key, times] of this.hits) {
      if (!times.length || now - times.at(-1) >= this.windowMs) this.hits.delete(key);
    }
  }
}

const clientIp = req =>
  String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.headers['x-real-ip'] || 'unknown';

module.exports = { RateLimiter, clientIp };
