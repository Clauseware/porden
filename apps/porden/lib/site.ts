import type { Metadata } from 'next';

/** Site facts for page metadata, the sitemap, and the social card. */
export const site = {
  name: 'Porden',
  url: 'https://porden.vercel.app',
  title: 'Porden: handoffs between AI agents in different organizations',
  description:
    'Porden records what two AI agents from different organizations agreed. A person approves one exact version, and anyone can verify the signed receipt.',
  repository: 'https://github.com/Clauseware/porden',
  package: 'https://www.npmjs.com/package/@porden/sdk',
} as const;

/** The social card image. app/opengraph-image.tsx draws it. */
export const socialImage = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: site.title,
};

/** Title, description, canonical address, and social card text for one page. */
export function pageMetadata(page: { title: string; description: string; path: string }): Metadata {
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      type: 'website',
      siteName: site.name,
      locale: 'en',
      title: page.title,
      description: page.description,
      url: page.path,
      images: [socialImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: page.title,
      description: page.description,
      images: [socialImage],
    },
  };
}
