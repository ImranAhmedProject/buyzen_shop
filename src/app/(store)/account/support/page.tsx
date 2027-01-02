import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { ticketAction } from '@/features/customers/actions';
import { requireUser } from '@/lib/auth/authorize';
import { adminDb } from '@/lib/firebase/admin';

export const metadata = { title: 'সাপোর্ট', robots: { index: false } };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { uid } = await requireUser('/account/support');
  const { id } = await searchParams;
  const { docs } = await adminDb().collection('supportTickets').where('userId', '==', uid).limit(100).get();
  const ticket = docs.find((d) => d.id === id); // only the customer's own tickets can be opened
  const messages = ticket ? (await ticket.ref.collection('messages').orderBy('createdAt').get()).docs : [];
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold">সাপোর্ট</h1>
      {ticket && (
        <section className="mt-3">
          <p className="font-bold">{ticket.get('subject')} · {ticket.get('status')}</p>
          <p className="mt-2">{ticket.get('message')}</p>
          {messages.map((m) => <p key={m.id} className="mt-2"><b>{m.get('authorType') === 'staff' ? 'সাপোর্ট' : 'আপনি'}:</b> {m.get('text')}</p>)}
        </section>
      )}
      <ActionForm key={ticket?.id ?? 'new'} action={ticketAction}>
        <input type="hidden" name="id" value={ticket?.id ?? ''} />
        {!ticket && <input name="subject" required aria-label="বিষয়" placeholder="বিষয়" className={box} />}
        {!ticket && <input name="orderNumber" aria-label="অর্ডার নম্বর" placeholder="অর্ডার নম্বর (ঐচ্ছিক)" className={box} />}
        <textarea name="message" required rows={4} aria-label="বার্তা" placeholder="আপনার বার্তা" className={box} />
      </ActionForm>
      <ul className="mt-4">
        {docs.map((d) => <li key={d.id}><Link href={`?id=${d.id}`} className="block border-b border-line py-3">{d.get('subject')} · {d.get('status')}</Link></li>)}
      </ul>
    </div>
  );
}
