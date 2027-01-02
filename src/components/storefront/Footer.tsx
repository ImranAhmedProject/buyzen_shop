import Link from 'next/link';
import { ActionForm } from '@/components/admin/ActionForm';
import { box } from '@/components/admin/Field';
import { Logo } from '@/components/shared/Logo';
import { brand } from '@/config/brand';
import { subscribeAction } from '@/features/content/actions';
import { getSite } from '@/features/content/site';

const names: Record<string, string> = { cod: 'ক্যাশ অন ডেলিভারি', bkash: 'বিকাশ', nagad: 'নগদ' };

export function Newsletter() {
  return (
    <div className="max-w-sm rounded-lg bg-white p-3 text-ink">
      <p className="font-bold">নিউজলেটার</p>
      <ActionForm action={subscribeAction} label="সাবস্ক্রাইব">
        <input name="email" type="email" required aria-label="ইমেইল" placeholder="আপনার ইমেইল" className={box} />
      </ActionForm>
    </div>
  );
}

function Column({ title, links }: { title: string; links: [string, string][] }) {
  if (!links.length) return null;
  return (
    <nav aria-label={title}>
      <h2 className="font-bold">{title}</h2>
      <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="block py-2 text-sm">{label}</Link></li>)}</ul>
    </nav>
  );
}

/** Contact details and links come only from what is configured in the database. */
export async function Footer() {
  const { settings, pages } = await getSite();
  const { contact = {}, social = {}, payments = {}, tagline } = settings;
  const whatsapp = (contact.whatsapp ?? '').replace(/\D/g, '').replace(/^0/, '880');
  const details = [
    contact.phone && ['ফোন', contact.phone, `tel:${contact.phone}`], contact.email && ['ইমেইল', contact.email, `mailto:${contact.email}`],
    whatsapp && ['WhatsApp', contact.whatsapp, `https://wa.me/${whatsapp}`], contact.address && ['ঠিকানা', contact.address, ''],
  ].filter(Boolean) as [string, string, string][];
  const socials = Object.entries(social).filter(([, url]) => url?.startsWith('https://'));
  const methods = ['cod', 'bkash', 'nagad'].filter((m) => payments[m]?.enabled ?? m === 'cod');
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Logo height={90} plate />
          <p className="mt-3 text-sm">{brand.slogan}</p>
          {tagline && <p className="text-sm">{tagline}</p>}
          <ul className="flex flex-wrap gap-3">{socials.map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noopener noreferrer" className="block py-2 text-sm capitalize underline">{name}</a></li>)}</ul>
        </div>
        <Column title="দ্রুত লিংক" links={[['হোম', '/'], ['শপ', '/shop'], ['নতুন পণ্য', '/shop?sort=new'], ['বেশি বিক্রি', '/shop?sort=popular']]} />
        <Column title="কাস্টমার সাপোর্ট" links={[['আমার অ্যাকাউন্ট ও অর্ডার', '/account'], ['সাপোর্ট', '/account/support'], ['কার্ট', '/cart']]} />
        <Column title="তথ্য" links={pages.filter((p) => p.footer).map((p): [string, string] => [p.title, `/page/${p.slug}`])} />
        {details.length > 0 && (
          <div>
            <h2 className="font-bold">যোগাযোগ</h2>
            <ul className="text-sm">{details.map(([label, value, href]) => <li key={label} className="py-2">{label}: {href ? <a href={href} className="underline">{value}</a> : value}</li>)}</ul>
          </div>
        )}
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8">
        <Newsletter />
        <p className="mt-4 text-sm">পেমেন্ট: {methods.map((m) => names[m]).join(' · ')}</p>
        <p className="mt-2 text-sm">© {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
      </div>
    </footer>
  );
}
