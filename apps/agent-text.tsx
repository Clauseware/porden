'use client';

import { createPordenClient } from '@porden/sdk/delivery';
import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';

// Agent text is untrusted. It can show simple formatting and links to the shop and courier sites,
// but no other links, no images and no raw HTML.
const ALLOWED = ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'code', 'pre', 'blockquote', 'a'];
// The page owns its headings, so a heading in a reply is shown as bold text.
const HEADINGS = { h1: 'strong', h2: 'strong', h3: 'strong', h4: 'strong' } as const;

/** An agent's reply, with its Markdown shown as formatting. */
export function AgentText({ text }: { text: string }) {
  const [peerOrigin, setPeerOrigin] = useState<string>();

  useEffect(() => {
    let active = true;
    createPordenClient()
      .getConfig()
      .then((config) => {
        if (active) setPeerOrigin(config.recipientOrigin);
      })
      .catch(() => {
        // Without the other site's address, its links stay plain text.
      });
    return () => {
      active = false;
    };
  }, []);

  function isOurLink(href: unknown) {
    // react-markdown empties an unsafe address, such as a javascript: link.
    if (typeof href !== 'string' || !href || !URL.canParse(href, location.origin)) return false;
    const { origin } = new URL(href, location.origin);
    return origin === location.origin || origin === peerOrigin;
  }

  return (
    <div className="agent-text">
      <Markdown
        allowedElements={[...ALLOWED, ...Object.keys(HEADINGS)]}
        allowElement={(element) => element.tagName !== 'a' || isOurLink(element.properties.href)}
        components={{
          ...HEADINGS,
          // A new tab keeps the conversation on this page.
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
        unwrapDisallowed
        skipHtml
      >
        {text}
      </Markdown>
    </div>
  );
}
