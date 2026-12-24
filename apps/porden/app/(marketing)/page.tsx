import type { Metadata } from 'next';
import { LandingPage } from '@/features/landing/components/landing-page';
import { faqs } from '@/features/landing/content';
import { pageMetadata, site } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: site.title,
  description: site.description,
  path: '/',
});

/** Structured data for search engines and agents. The text is the same as on the page. */
const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: site.name, url: site.url, description: site.description },
    {
      '@type': 'SoftwareApplication',
      name: site.name,
      url: site.url,
      description: site.description,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      sameAs: [site.repository, site.package],
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqs.map(function question(faq) {
        return {
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        };
      }),
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        // "<" is escaped so that page text cannot close the script element.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replaceAll('<', '\\u003c'),
        }}
        type="application/ld+json"
      />
      <LandingPage />
    </>
  );
}
