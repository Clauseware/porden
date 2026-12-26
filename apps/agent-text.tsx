import Markdown from 'react-markdown';

// Agent text is untrusted. It can show simple formatting, but no links, images or raw HTML.
const ALLOWED = ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'code', 'pre', 'blockquote'];
// The page owns its headings, so a heading in a reply is shown as bold text.
const HEADINGS = { h1: 'strong', h2: 'strong', h3: 'strong', h4: 'strong' } as const;

/** An agent's reply, with its Markdown shown as formatting. */
export function AgentText({ text }: { text: string }) {
  return (
    <div className="agent-text">
      <Markdown
        allowedElements={[...ALLOWED, ...Object.keys(HEADINGS)]}
        components={HEADINGS}
        unwrapDisallowed
        skipHtml
      >
        {text}
      </Markdown>
    </div>
  );
}
