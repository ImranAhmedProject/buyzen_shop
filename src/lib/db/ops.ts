import { FieldValue, type Firestore, type Transaction, type WriteBatch } from 'firebase-admin/firestore';

export type Op = { op: 'set' | 'update' | 'delete'; path: string; data?: object; merge?: boolean };

/** Turns the ShopVerse planners' placeholders into Admin SDK values. */
export function resolve(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(resolve);
  if (!value || typeof value !== 'object') return value;
  const { $op, n } = value as { $op?: string; n?: number };
  if ($op === 'inc') return FieldValue.increment(n!);
  if ($op === 'ts') return FieldValue.serverTimestamp();
  if ($op === 'del') return FieldValue.delete();
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
}

export function applyOps(db: Firestore, writer: Transaction | WriteBatch, ops: Op[]) {
  const tx = writer as Transaction; // both share set / update / delete
  for (const { op, path, data, merge } of ops) {
    const ref = db.doc(path);
    if (op === 'delete') tx.delete(ref);
    else if (op === 'update') tx.update(ref, resolve(data) as Record<string, unknown>);
    else tx.set(ref, resolve(data) as Record<string, unknown>, { merge: !!merge });
  }
}
