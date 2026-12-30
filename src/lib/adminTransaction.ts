import 'server-only';
import { FieldValue, type Transaction } from 'firebase-admin/firestore';
import { auditEntry, type AuditInput } from './auditEntry';
import { requireStaff } from './auth/authorize';
import { adminDb } from './firebase/admin';
import type { Permission } from './permissions';

/** Use for every privileged write: authorises, then commits change and audit entry atomically. */
export async function adminTransaction<T>(
  permission: Permission,
  run: (tx: Transaction) => Promise<{ result: T; audit: AuditInput }>,
): Promise<T> {
  const { uid, staff } = await requireStaff(permission);
  return adminDb().runTransaction(async (tx) => {
    const { result, audit } = await run(tx);
    tx.create(adminDb().collection('auditLogs').doc(), {
      ...auditEntry({ uid, ...staff }, audit), createdAt: FieldValue.serverTimestamp(),
    });
    return result;
  });
}
