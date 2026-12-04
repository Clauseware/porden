'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export function GuaranteeList({
  items,
}: {
  items: readonly { title: string; body: string; figure: ReactNode }[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const last = items.length - 1;

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const range = section.offsetHeight - window.innerHeight;
      const share = Math.min(1, Math.max(0, -rect.top / Math.max(1, range)));
      setActive(Math.min(last, Math.round(share * last)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [last]);

  return (
    <section className="relative pin:h-[400vh]" id="guarantees" ref={sectionRef}>
      <div className="flex flex-col pin:sticky pin:top-0 pin:h-dvh pin:overflow-hidden">
        <div className="mx-auto flex w-full max-w-6xl grow flex-col justify-center px-4 pt-20 pb-6 sm:px-6">
          <div className="guarantees flex flex-col gap-8">
            <h2 className="font-heading text-4xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-5xl">
              Built to fail safely, <span className="thread-text">not to look successful.</span>
            </h2>
            <ol className="flex flex-col gap-14 pin:gap-6">
              {items.map((item, index) => (
                <li
                  className="guarantee"
                  data-active={index === active ? '' : undefined}
                  key={item.title}
                >
                  <div className="guarantee-copy flex gap-4">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-px w-8 shrink-0 bg-linear-to-r from-primary to-transparent"
                    />
                    <div className="flex flex-col gap-1">
                      <h3 className="text-lg font-medium tracking-[-0.01em]">{item.title}</h3>
                      <p className="text-sm text-pretty text-muted-foreground">{item.body}</p>
                    </div>
                  </div>
                  <div className="guarantee-figure">{item.figure}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="mx-auto mb-6 hidden w-full max-w-6xl gap-2 px-4 sm:px-6 pin:flex"
        >
          {items.map((item, index) => (
            <span
              className="h-0.5 grow rounded-full bg-foreground/10 transition-colors duration-500"
              key={item.title}
              style={index <= active ? { backgroundColor: 'var(--brand-lavender)' } : undefined}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
