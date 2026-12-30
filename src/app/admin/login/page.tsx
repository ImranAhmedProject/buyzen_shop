import type { Metadata } from 'next';
import { Logo } from '@/components/shared/Logo';
import { LoginForm } from '@/features/auth/LoginForm';

export const metadata: Metadata = { title: 'অ্যাডমিন লগইন', robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section className="w-full max-w-sm rounded-2xl border border-line bg-white p-6 text-center">
        <Logo height={140} eager />
        <h1 className="mt-4 text-xl font-bold">অ্যাডমিন লগইন</h1>
        <LoginForm admin />
      </section>
    </main>
  );
}
