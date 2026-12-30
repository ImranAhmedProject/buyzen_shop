/** Only same-site relative paths may follow a login. */
export const safeNext = (next: unknown, fallback = '/account') =>
  typeof next === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : fallback;
