import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/shared/Logo';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { requireStaff } from '@/lib/auth/authorize';
import { ROLES, can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'অ্যাডমিন', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { staff } = await requireStaff();
  return (
    <div className="min-h-dvh md:flex">
      <aside className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white p-4 md:w-64 md:flex-col md:justify-start md:border-r md:border-b-0">
        <Logo height={90} eager />
        <p className="text-sm text-muted">{staff.name} · {ROLES[staff.role].bn}</p>
        <nav className="flex gap-4 text-sm md:flex-col">
          <Link href="/admin" className="py-3">ড্যাশবোর্ড</Link>
          {can(staff, 'orders.read') && <Link href="/admin/orders" className="py-3">অর্ডার</Link>}
          {can(staff, 'audit.read') && <Link href="/admin/audit-logs" className="py-3">অডিট লগ</Link>}
        </nav>
        <LogoutButton />
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
