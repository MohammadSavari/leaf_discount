'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { priceAt, priceScale, stepPath } from '@/lib/chart';
import * as deals from '@/lib/deals';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';
import type { PricePoint } from '@/lib/watchlist';

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 48 };

interface Props {
  history: PricePoint[]; // at least one point, oldest first
  seenAt: number;
  target: number | null;
  // Formatted on the server, because browsers may format dates slightly differently.
  startLabel: string;
  endLabel: string;
}

export function PriceChart({ history, seenAt, target, startLabel, endLabel }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(340);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (!svg.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(svg.current);
    return () => observer.disconnect();
  }, []);

  // The line stops when the price was last seen. What it did after that is unknown.
  const start = history[0]?.t ?? seenAt;
  const end = Math.max(seenAt, history.at(-1)?.t ?? seenAt);
  const right = width - PAD.right;
  const bottom = HEIGHT - PAD.bottom;
  const scale = priceScale([...history.map(h => h.p), ...(target === null ? [] : [target])]);
  const x = (t: number) => (end === start ? right : PAD.left + ((t - start) / (end - start)) * (right - PAD.left));
  const y = (p: number) => bottom - ((p - scale.min) / (scale.max - scale.min)) * (bottom - PAD.top);

  const at = selected ?? end;
  const price = priceAt(history, at) ?? 0;

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const share = (e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / (right - PAD.left);
    setSelected(start + Math.min(1, Math.max(0, share)) * (end - start));
  };
  const step = (e: KeyboardEvent) => {
    const stops = [...new Set([...history.map(h => h.t), end])];
    const next = e.key === 'ArrowLeft' ? stops.findLast(t => t < at) : e.key === 'ArrowRight' ? stops.find(t => t > at) : undefined;
    if (e.key === 'Escape') setSelected(null);
    if (next === undefined) return;
    e.preventDefault();
    setSelected(next);
  };

  return (
    <figure className="chart">
      <p className="readout" aria-live="polite">
        {selected === null ? text.chartHint : <><strong>{deals.money(price)}</strong> {formatDate(at)}</>}
      </p>
      <svg
        ref={svg}
        height={HEIGHT}
        role="img"
        aria-label={text.chartLabel}
        tabIndex={0}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => setSelected(null)}
        onKeyDown={step}
        onBlur={() => setSelected(null)}
      >
        {scale.ticks.map(p => (
          <g key={p}>
            <line className="grid" x1={PAD.left} x2={right} y1={y(p)} y2={y(p)} />
            <text x={PAD.left - 8} y={y(p)} dy="0.35em" textAnchor="end">${p}</text>
          </g>
        ))}
        <text x={PAD.left} y={HEIGHT - 6}>{startLabel}</text>
        {endLabel !== startLabel && <text x={right} y={HEIGHT - 6} textAnchor="end">{endLabel}</text>}
        {target !== null && (
          <>
            <line className="target" x1={PAD.left} x2={right} y1={y(target)} y2={y(target)} />
            <text className="halo" x={PAD.left + 4} y={y(target)} dy="1.25em">{text.target} {deals.money(target)}</text>
          </>
        )}
        <path className="line" d={stepPath(history, end, x, y)} />
        {selected !== null && <line className="crosshair" x1={x(at)} x2={x(at)} y1={PAD.top} y2={bottom} />}
        <circle className="dot" cx={x(at)} cy={y(price)} r={5} />
      </svg>
    </figure>
  );
}
