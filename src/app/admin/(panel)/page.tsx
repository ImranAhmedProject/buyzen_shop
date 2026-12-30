import { requireStaff } from '@/lib/auth/authorize';
import { PERMISSIONS, can } from '@/lib/permissions';

export default async function AdminHomePage() {
  const { staff } = await requireStaff();
  return (
    <>
      <h1 className="text-xl font-bold">ড্যাশবোর্ড</h1>
      <p className="mt-2 text-muted">আপনার অনুমতিসমূহ</p>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {PERMISSIONS.filter((p) => can(staff, p)).map((p) => <li key={p}>{p}</li>)}
      </ul>
    </>
  );
}
