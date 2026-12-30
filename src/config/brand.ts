export const brand = {
  name: 'BuyZen Shop',
  slogan: 'SHOP SMART • LIVE BETTER',
  logo: { src: '/brand/logo.png', width: 1239, height: 586 },
} as const;
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
