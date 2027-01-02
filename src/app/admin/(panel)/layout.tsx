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
        <nav className="flex flex-wrap gap-x-4 text-sm md:flex-col">
          <Link href="/admin" className="py-3">ড্যাশবোর্ড</Link>
          {can(staff, 'orders.read') && <Link href="/admin/orders" className="py-3">অর্ডার</Link>}
          {can(staff, 'products.write') && <Link href="/admin/products" className="py-3">পণ্য</Link>}
          {can(staff, 'inventory.read') && <Link href="/admin/inventory" className="py-3">ইনভেন্টরি</Link>}
          {can(staff, 'categories.write') && <Link href="/admin/catalog" className="py-3">ক্যাটাগরি ও ব্র্যান্ড</Link>}
          {can(staff, 'coupons.write') && <Link href="/admin/coupons" className="py-3">কুপন</Link>}
          {can(staff, 'shipping.write') && <Link href="/admin/shipping" className="py-3">ডেলিভারি</Link>}
          {can(staff, 'settings.write') && <Link href="/admin/payments" className="py-3">পেমেন্ট</Link>}
          {can(staff, 'staff.manage') && <Link href="/admin/staff" className="py-3">স্টাফ</Link>}
          {can(staff, 'customers.read') && <Link href="/admin/customers" className="py-3">কাস্টমার</Link>}
          {can(staff, 'reviews.moderate') && <Link href="/admin/reviews" className="py-3">রিভিউ</Link>}
          {can(staff, 'support.read') && <Link href="/admin/support" className="py-3">সাপোর্ট</Link>}
          {can(staff, 'content.write') && <Link href="/admin/pages" className="py-3">পেজ</Link>}
          {can(staff, 'audit.read') && <Link href="/admin/audit-logs" className="py-3">অডিট লগ</Link>}
        </nav>
        <LogoutButton />
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
