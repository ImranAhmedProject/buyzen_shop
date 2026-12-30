import { describe, expect, it } from 'vitest';
import { safeNext } from '../../src/lib/security/safeNext';
import { auditEntry } from '../../src/lib/auditEntry';
import { rateLimited } from '../../src/lib/security/rateLimit';

describe('audit entry', () => {
  it('has exactly the keys the rules allow (plus server createdAt)', () => {
    const entry = auditEntry({ uid: 'u', email: 'e', role: 'super_admin' },
      { action: 'a'.repeat(99), entity: 'x', entityId: '1', summary: 's'.repeat(999) });
    expect(Object.keys(entry)).toEqual(['actorUid', 'actorEmail', 'actorRole', 'action', 'entity', 'entityId', 'summary', 'before', 'after']);
    expect([entry.action.length, entry.summary.length]).toEqual([80, 600]);
  });
});

describe('rate limit', () => {
  it('blocks the 11th attempt and recovers after the window', () => {
    const results = Array.from({ length: 11 }, () => rateLimited('ip', 10, 1000, 0));
    expect(results.indexOf(true)).toBe(10);
    expect(rateLimited('ip', 10, 1000, 2000)).toBe(false);
  });
});

describe('login redirect', () => {
  it('allows same-site paths only', () => {
    expect(safeNext('/checkout')).toBe('/checkout');
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '/\t/evil.com', undefined]) expect(safeNext(bad)).toBe('/account');
  });
});
