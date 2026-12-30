// Per server instance only; Firebase Auth's own limits are the main brute-force guard.
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max = 10, windowMs = 60_000, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(key, recent);
  return recent.length > max;
}
