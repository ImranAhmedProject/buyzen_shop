import { LoginForm } from '@/features/auth/LoginForm';
import { safeNext } from '@/lib/security/safeNext';

export const metadata = { title: 'লগইন', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return (
    <section className="mx-auto max-w-sm rounded-2xl border border-line bg-white p-6 text-center">
      <h1 className="text-xl font-bold">আপনার অ্যাকাউন্ট</h1>
      <LoginForm next={next} />
    </section>
  );
}
