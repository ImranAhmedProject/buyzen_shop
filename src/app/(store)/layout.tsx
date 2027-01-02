import Link from 'next/link';
import { CartLink } from '@/features/cart/CartLink';
import { Logo } from '@/components/shared/Logo';
import { Footer } from '@/components/storefront/Footer';
import { getSite } from '@/features/content/site';

export const revalidate = 86400; // keeps the footer year current

export default async function StoreLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { announcement } = (await getSite()).settings;
  return (
    <div className="flex min-h-dvh flex-col">
      {announcement?.enabled && announcement.text && (
        <p className="bg-brand-2 px-4 py-2 text-center text-sm text-white">
          <Link href={announcement.link?.replace(/^#\//, '/') || '/shop'}>{announcement.text}</Link>
        </p>
      )}
      <header className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-2">
          <div className="flex flex-wrap items-center gap-x-3">
            <Link href="/" className="shrink-0"><Logo height={64} eager /></Link>
            <form action="/shop" className="order-last w-full md:order-none md:ml-auto md:w-72">
              <input name="q" aria-label="পণ্য খুঁজুন" placeholder="পণ্য খুঁজুন" className="min-h-11 w-full rounded-lg border border-line px-3" />
            </form>
            <Link href="/shop" className="ml-auto py-3 font-bold md:ml-0">শপ</Link>
            <CartLink />
            <Link href="/account" className="py-3 font-bold">অ্যাকাউন্ট</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">{children}</main>
      <Footer />
    </div>
  );
}
