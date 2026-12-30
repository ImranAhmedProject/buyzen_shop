import type { Metadata, Viewport } from 'next';
import { brand, siteUrl } from '@/config/brand';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${brand.name} — ${brand.slogan}`, template: `%s | ${brand.name}` },
  description: brand.slogan,
  applicationName: brand.name,
};
export const viewport: Viewport = { themeColor: '#078fe8' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn">
      <body className="bg-surface text-ink antialiased">{children}</body>
    </html>
  );
}
