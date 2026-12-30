import Image from 'next/image';
import { brand } from '@/config/brand';

type Props = { height: number; plate?: boolean; eager?: boolean };

/** Official logo, never recoloured or re-encoded. `plate` adds white behind it on dark surfaces. */
export function Logo({ height, plate = false, eager = false }: Props) {
  const { src, width, height: natural } = brand.logo;
  const image = (
    <Image src={src} alt={`${brand.name} — ${brand.slogan}`} width={Math.round((height * width) / natural)}
      height={height} loading={eager ? 'eager' : 'lazy'} unoptimized className="mx-auto h-auto max-w-full" />
  );
  return plate ? <span className="inline-block max-w-full rounded-lg bg-white p-3">{image}</span> : image;
}
