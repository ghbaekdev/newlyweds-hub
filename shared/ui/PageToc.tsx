'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { currentSection } from '@/shared/lib/currentSection';

export type TocItem = {
  /** 이동할 요소의 id */
  id: string;
  label: string;
  number?: string;
};

type Props = { title: string; items: TocItem[] };

/** 넓은 화면에서 본문 왼쪽에 고정되는 목차. hub-detail 안에 본문과 나란히 둔다. */
export default function PageToc({ title, items }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const current = useSyncExternalStore(
    subscribe,
    () => readCurrent(items),
    () => items[0]?.id,
  );

  // 목차가 화면보다 길 때 현재 항목이 보이게 목차만 움직인다.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector('[aria-current]');
    if (!nav || !link) return;
    const box = nav.getBoundingClientRect();
    const { top, bottom } = link.getBoundingClientRect();
    if (top < box.top) nav.scrollTop -= box.top - top;
    else if (bottom > box.bottom) nav.scrollTop += bottom - box.bottom;
  }, [current]);

  return (
    <nav
      ref={navRef}
      aria-label={title}
      className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] self-start overflow-y-auto text-sm lg:block"
    >
      <p className="flex min-h-11 items-center pl-4 font-semibold">{title}</p>
      <ol className="border-hub-line border-l">
        {items.map(({ id, label, number }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={id === current ? 'location' : undefined}
              className="text-hub-muted hover:text-hub-ink aria-[current]:border-hub-accent aria-[current]:text-hub-ink -ml-px flex min-h-10 items-center gap-2 border-l-2 border-transparent py-1.5 pr-2 pl-3.5 -outline-offset-2! aria-[current]:font-semibold"
            >
              {number && <span className="tabular-nums">{number}</span>}
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const events = ['scroll', 'resize', 'hashchange'] as const;

function subscribe(onChange: () => void) {
  events.forEach((event) => window.addEventListener(event, onChange, { passive: true }));
  return () => events.forEach((event) => window.removeEventListener(event, onChange));
}

function readCurrent(items: TocItem[]) {
  const { scrollHeight, clientHeight } = document.documentElement;
  return currentSection(
    // 늦게 도착하는 섹션은 아직 화면에 없을 수 있다.
    items.flatMap(({ id }) => {
      const element = document.getElementById(id);
      return element ? [{ id, top: element.getBoundingClientRect().top }] : [];
    }),
    {
      height: clientHeight,
      remaining: scrollHeight - clientHeight - window.scrollY,
      hash: window.location.hash.slice(1),
    },
  );
}
