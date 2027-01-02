import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { Check, box } from '@/components/admin/Field';
import { replyAction } from '@/features/moderation/actions';
import { requireStaff } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';
import { can } from '@/lib/permissions';

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { staff } = await requireStaff('support.read');
  const { id } = await searchParams;
  const tickets = adminDb().collection('supportTickets');
  const { docs } = await tickets.orderBy('updatedAt', 'desc').limit(100).get();
  const ticket = docs.find((d) => d.id === id);
  const messages = ticket ? (await ticket.ref.collection('messages').orderBy('createdAt').get()).docs : [];
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold">সাপোর্ট</h1>
      {ticket && (
        <section className="mt-3 rounded-xl border border-line bg-white p-3">
          <p className="font-bold">{ticket.get('subject')} · {ticket.get('status')}</p>
          <p className="text-sm text-muted">{ticket.get('name')} · {ticket.get('email')}</p>
          {messages.map((m) => <p key={m.id} className="mt-2"><b>{m.get('authorType') === 'staff' ? 'স্টাফ' : 'কাস্টমার'}:</b> {m.get('text')}</p>)}
          {can(staff, 'support.reply') && (
            <ActionForm key={ticket.id} action={replyAction}>
              <input type="hidden" name="id" value={ticket.id} />
              <textarea name="text" required rows={4} aria-label="উত্তর" placeholder="উত্তর লিখুন" className={box} />
              <Check label="টিকেট বন্ধ করুন" name="close" />
            </ActionForm>
          )}
        </section>
      )}
      <ul className="mt-3">
        {docs.map((d) => <li key={d.id}><Link href={`?id=${d.id}`} className="block border-b border-line py-3">{d.get('subject')} · {d.get('status')}</Link></li>)}
      </ul>
    </div>
  );
}
