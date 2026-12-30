import type { MetadataRoute } from 'next';
import { brand } from '@/config/brand';

export default function manifest(): MetadataRoute.Manifest {
  const icon = (src: string, sizes: string, purpose: 'any' | 'maskable' = 'any') =>
    ({ src, sizes, purpose, type: 'image/png' });
  return {
    name: brand.name, short_name: 'BuyZen', description: brand.slogan, lang: 'bn',
    start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#078fe8',
    icons: [
      icon('/icons/icon-192.png', '192x192'),
      icon('/icons/icon-512.png', '512x512'),
      icon('/icons/icon-maskable-512.png', '512x512', 'maskable'),
    ],
  };
}
