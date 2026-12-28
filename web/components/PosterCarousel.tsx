'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import type { Poster } from '@/lib/api';
import { cn } from '@/lib/cn';

const SECONDS_PER_POSTER = 5;

/**
 * Home posters (images the admin uploads and orders, CLAUDE.md §4.10), like the app's banner
 * (mobile/components/home/PosterCarousel.tsx): one poster at a time, moving on by itself every few
 * seconds, with dots underneath. Swipe on a phone or click a dot to change it; it pauses while
 * the pointer is on it. No scrollbar. A poster with a link opens it: an app path such as
 * "/packages", or a web address.
 */
export function PosterCarousel({ posters }: { posters: Poster[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const count = posters.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), SECONDS_PER_POSTER * 1000);
    return () => clearInterval(t);
  }, [count, paused]);

  if (count === 0) return null;
  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section aria-roledescription="carousel" aria-label="News from RoomPay" className="flex flex-col gap-2.5">
      <div
        className="relative touch-pan-y overflow-hidden rounded-3xl border border-border bg-surface"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={(e) => {
          start.current = e.clientX;
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const dx = e.clientX - start.current;
          start.current = null;
          if (Math.abs(dx) > 40) {
            swiped.current = true;
            go(current + (dx < 0 ? 1 : -1));
          }
        }}
        // A swipe must not also open the poster's link.
        onClickCapture={(e) => {
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${current * 100}%)` }}>
          {posters.map((p, i) => {
            // eslint-disable-next-line @next/next/no-img-element -- admin uploads come from Cloudflare R2, already shrunk
            const img = <img src={p.imageUrl} alt={p.title} draggable={false} className="aspect-[2/1] w-full select-none object-cover" />;
            const box = 'w-full shrink-0';
            const hidden = i !== current;
            if (!p.link) return <div key={p.id} className={box} aria-hidden={hidden}>{img}</div>;
            return p.link.startsWith('/') ? (
              <Link key={p.id} href={p.link} className={box} aria-hidden={hidden} tabIndex={hidden ? -1 : undefined}>
                {img}
              </Link>
            ) : (
              <a key={p.id} href={p.link} target="_blank" rel="noopener noreferrer" className={box} aria-hidden={hidden} tabIndex={hidden ? -1 : undefined}>
                {img}
              </a>
            );
          })}
        </div>
      </div>

      {count > 1 ? (
        <div className="flex justify-center">
          {posters.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show poster ${i + 1} of ${count}`}
              aria-current={i === current}
              className="flex h-6 items-center px-[3px]"
            >
              <span className={cn('block h-1.5 rounded-full transition-all', i === current ? 'w-5 bg-primary' : 'w-1.5 bg-border hover:bg-muted')} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
