import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

export default async function AuditLogsPage() {
  await requireStaff('audit.read');
  const { docs } = await adminDb().collection('auditLogs').orderBy('createdAt', 'desc').limit(50).get();
  return (
    <>
      <h1 className="text-xl font-bold">অডিট লগ (সর্বশেষ ৫০)</h1>
      {docs.length === 0 ? <p className="mt-3 text-muted">কোনো এন্ট্রি নেই।</p> : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{['সময়', 'কে', 'কাজ', 'বিবরণ'].map((h) => <th key={h} className="border-b border-line p-2">{h}</th>)}</tr></thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc.id} className="border-b border-line align-top">
                  <td className="p-2">{doc.get('createdAt')?.toDate().toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })}</td>
                  <td className="p-2">{doc.get('actorEmail')}</td>
                  <td className="p-2">{doc.get('action')}</td>
                  <td className="p-2">{doc.get('summary')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
