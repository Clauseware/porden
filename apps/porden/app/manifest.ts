import type { MetadataRoute } from 'next';
import { brandColors } from '@/lib/brand-colors';
import { site } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  const colors = brandColors();
  return {
    name: site.name,
    short_name: site.name,
    description: site.description,
    start_url: '/',
    display: 'browser',
    background_color: colors.nearBlack,
    theme_color: colors.nearBlack,
    icons: [
      { src: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
      { src: '/apple-icon', type: 'image/png', sizes: '180x180' },
    ],
  };
}
