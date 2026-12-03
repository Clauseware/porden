import type { ReactNode } from 'react';
import './workspace.css';

// The joined two-part panel on the merchant and courier home pages: what the person does on the
// left, what follows from it on the right.
export function Workspace({ children }: { children: ReactNode }) {
  return <div className="workspace">{children}</div>;
}

export function Zone(props: {
  step: string;
  title: string;
  side?: boolean;
  // A zone that reports an outcome: its heading can take focus and names the zone.
  result?: { headingId: string; status: string };
  children: ReactNode;
}) {
  const Tag = props.side ? 'aside' : 'section';
  return (
    <Tag
      className={props.result ? 'zone result' : 'zone'}
      data-status={props.result?.status}
      aria-labelledby={props.result?.headingId}
    >
      <div className="section-title">
        <span className="step">{props.step}</span>
        <h2 id={props.result?.headingId} tabIndex={props.result ? -1 : undefined}>
          {props.title}
        </h2>
      </div>
      {props.children}
    </Tag>
  );
}
