import type { Firestore } from 'firebase-admin/firestore';

type Doc = Record<string, unknown>;
export function fakeDb(seed: Record<string, Doc>) {
  const store = new Map(Object.entries(seed));
  const tx = {
    get: async (ref: { path: string }) => ({ exists: store.has(ref.path), data: () => store.get(ref.path) }),
    set: (ref: { path: string }, data: Doc) => store.set(ref.path, data),
    update: (ref: { path: string }, data: Doc) => store.set(ref.path, { ...store.get(ref.path), ...data }),
    delete: (ref: { path: string }) => store.delete(ref.path),
  };
  const db = { doc: (path: string) => ({ path }), runTransaction: (run: (t: typeof tx) => unknown) => run(tx) };
  return { db: db as unknown as Firestore, store };
}
