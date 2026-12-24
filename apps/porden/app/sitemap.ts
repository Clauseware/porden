import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { source } from '@/lib/source';

export default function sitemap(): MetadataRoute.Sitemap {
  const docs = source.getPages().map(function docsPath(page) {
    return page.url;
  });
  return ['/', '/evidence', ...docs].map(function entry(path) {
    return { url: `${site.url}${path === '/' ? '' : path}` };
  });
}
