'use client';

import { useMemo, useRef, useState } from 'react';

import { formatUsd } from '@/lib/money';
import { shortDate } from '@/lib/dates';
import type { DayPoint } from '@/lib/types';

/**
 * Package revenue vs rewards paid, per day (two lines, one y-axis). Colours: blue and the
 * bronze tier colour, a pair that passes the colour-blind checks on the dark surface.
 * Hover (or keyboard arrows) shows a crosshair with both values; a table copy is there for
 * screen readers.
 */
const W = 720;
const H = 260;
const PAD = { l: 48, r: 16, t: 12, b: 28 };
const SERIES = [
  { key: 'revenue' as const, label: 'Package revenue', stroke: 'stroke-blue', fill: 'fill-blue', dot: 'bg-blue' },
  { key: 'payouts' as const, label: 'Rewards paid', stroke: 'stroke-tier-bronze', fill: 'fill-tier-bronze', dot: 'bg-tier-bronze' },
];

/** Whole dollars, for the axis only (never used for money math). */
const dollars = (units: bigint) => Number(units / 100n) / 100;

export function RevenueChart({ points }: { points: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const { x, y, ticks, paths } = useMemo(() => {
    const max = Math.max(1, ...points.flatMap((p) => [dollars(p.revenue), dollars(p.payouts)]));
    // A "nice" top value for the axis: 1, 2 or 5 × 10ⁿ.
    const step = (() => {
      const raw = max / 4;
      const p = 10 ** Math.floor(Math.log10(raw));
      return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
    })();
    const top = step * Math.ceil(max / step);
    const xf = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(1, points.length - 1);
    const yf = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
    const line = (k: 'revenue' | 'payouts') => points.map((p, i) => `${i ? 'L' : 'M'}${xf(i).toFixed(1)},${yf(dollars(p[k])).toFixed(1)}`).join(' ');
    const area = (k: 'revenue' | 'payouts') => `${line(k)} L${xf(points.length - 1)},${yf(0)} L${xf(0)},${yf(0)} Z`;
    return {
      x: xf,
      y: yf,
      ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step),
      paths: { revenue: { line: line('revenue'), area: area('revenue') }, payouts: { line: line('payouts'), area: area('payouts') } },
    };
  }, [points]);

  const onMove = (clientX: number) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((clientX - box.left) / box.width) * W;
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  const h = hover !== null ? points[hover] : null;
  const last = points[points.length - 1];

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink/85" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2">
            <span className={`h-0.5 w-4 rounded-full ${s.dot}`} />
            {s.label}
          </span>
        ))}
      </div>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label="Package revenue and rewards paid per day, last 14 days. Use the table below for exact values."
        tabIndex={0}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((v) => Math.min(points.length - 1, (v ?? -1) + 1));
          if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? points.length) - 1));
        }}
        onBlur={() => setHover(null)}
      >
        <defs>
          {SERIES.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopOpacity="0.28" className={s.fill.replace('fill-', 'text-')} stopColor="currentColor" />
              <stop offset="1" stopOpacity="0" className={s.fill.replace('fill-', 'text-')} stopColor="currentColor" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="stroke-border" strokeDasharray={t ? '3 4' : undefined} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
              ${t >= 1000 ? `${t / 1000}k` : t}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % 3 === 0 || i === points.length - 1 ? (
            <text key={p.day} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted text-[11px]">
              {shortDate(p.day)}
            </text>
          ) : null,
        )}
        {SERIES.map((s) => (
          <g key={s.key}>
            <path d={paths[s.key].area} fill={`url(#g-${s.key})`} />
            <path d={paths[s.key].line} className={s.stroke} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ))}
        {/* Direct labels at the right end, so the lines aren't told apart by colour alone. */}
        {last && hover === null
          ? SERIES.map((s) => (
              <circle key={s.key} cx={x(points.length - 1)} cy={y(dollars(last[s.key]))} r={4} className={`${s.fill} stroke-surface`} strokeWidth={2} />
            ))
          : null}
        {h && hover !== null ? (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className="stroke-muted/60" />
            {SERIES.map((s) => (
              <circle key={s.key} cx={x(hover)} cy={y(dollars(h[s.key]))} r={5} className={`${s.fill} stroke-surface`} strokeWidth={2} />
            ))}
          </g>
        ) : null}
      </svg>

      {h && hover !== null ? (
        <div
          className="pointer-events-none absolute top-8 min-w-44 rounded-xl border border-border bg-bg/95 px-3 py-2 text-xs shadow-xl"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > points.length / 2 ? '-110%' : '10%'})` }}
        >
          <p className="mb-1 font-bold">{shortDate(h.day)}</p>
          {SERIES.map((s) => (
            <p key={s.key} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-ink/85">
                <span className={`size-2 rounded-full ${s.dot}`} />
                {s.label}
              </span>
              <b className="tabular-nums">{formatUsd(h[s.key])}</b>
            </p>
          ))}
          <p className="mt-1 flex justify-between border-t border-border pt-1 text-success">
            <span>Kept</span>
            <b className="tabular-nums">{formatUsd(h.revenue - h.payouts)}</b>
          </p>
        </div>
      ) : null}

      <table className="sr-only">
        <caption>Package revenue and rewards paid per day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Package revenue</th>
            <th>Rewards paid</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <td>{shortDate(p.day)}</td>
              <td>{formatUsd(p.revenue)}</td>
              <td>{formatUsd(p.payouts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

