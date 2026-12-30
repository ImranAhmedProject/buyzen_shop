import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { can, type Permission } from '@/lib/permissions';
import { getSession } from './session';

/** Call in every admin page and server action. The Admin SDK bypasses Firestore rules. */
export async function requireStaff(permission?: Permission) {
  const session = await getSession();
  if (!session) redirect('/admin/login');
  if (permission && !can(session.staff, permission)) notFound();
  return session;
}
