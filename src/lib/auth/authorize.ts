import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { can, type Permission } from '@/lib/permissions';
import { getSession } from './session';

export async function requireUser(next = '/account') {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session;
}

/** Call in every admin page and server action. The Admin SDK bypasses Firestore rules. */
export async function requireStaff(permission?: Permission) {
  const session = await getSession();
  if (!session?.staff) redirect('/admin/login');
  const { uid, staff } = session;
  if (permission && !can(staff, permission)) notFound();
  return { uid, staff };
}
