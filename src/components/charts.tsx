"use client";

import { useMemo } from "react";

export interface Series {
  label: string;
  color: string;
  points: { x: number; y: number }[];
}

// Multi-series line chart on a shared linear domain.
export function LineChart({
  series,
  width = 640,
  height = 260,
  xLabel,
  yLabel,
  logX = false,
}: {
  series: Series[];
  width?: number;
  height?: number;
  xLabel?: string;
  yLabel?: string;
  logX?: boolean;
}) {
  const pad = { l: 46, r: 16, t: 14, b: 34 };
  const all = series.flatMap((s) => s.points);
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const yPad = (yMax - yMin) * 0.08 || 1;

  const sx = (x: number) =>
    pad.l + ((x - xMin) / (xMax - xMin || 1)) * (width - pad.l - pad.r);
  const sy = (y: number) =>
    height -
    pad.b -
    ((y - (yMin - yPad)) / (yMax + yPad - (yMin - yPad) || 1)) *
      (height - pad.t - pad.b);

  const xTicks = 5;
  const yTicks = 4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
      <rect x={0} y={0} width={width} height={height} fill="transparent" />
      {/* grid + y ticks */}
      {Array.from({ length: yTicks + 1 }).map((_, i) => {
        const val = yMin - yPad + ((yMax + yPad - (yMin - yPad)) * i) / yTicks;
        const yy = sy(val);
        return (
          <g key={`y${i}`}>
            <line x1={pad.l} x2={width - pad.r} y1={yy} y2={yy} stroke="rgba(99,130,190,0.14)" />
            <text x={pad.l - 6} y={yy + 3} textAnchor="end" fontSize={9} fill="#7f92b5">
              {fmt(val)}
            </text>
          </g>
        );
      })}
      {/* x ticks */}
      {Array.from({ length: xTicks + 1 }).map((_, i) => {
        const val = xMin + ((xMax - xMin) * i) / xTicks;
        const xx = sx(val);
        return (
          <g key={`x${i}`}>
            <line x1={xx} x2={xx} y1={pad.t} y2={height - pad.b} stroke="rgba(99,130,190,0.08)" />
            <text x={xx} y={height - pad.b + 14} textAnchor="middle" fontSize={9} fill="#7f92b5">
              {logX ? `10^${val.toFixed(0)}` : fmt(val)}
            </text>
          </g>
        );
      })}
      {series.map((s) => (
        <path
          key={s.label}
          d={s.points
            .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
            .join(" ")}
          fill="none"
          stroke={s.color}
          strokeWidth={2}
        />
      ))}
      {xLabel && (
        <text x={(width) / 2} y={height - 2} textAnchor="middle" fontSize={10} fill="#9fb0d0">
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text
          x={12}
          y={height / 2}
          textAnchor="middle"
          fontSize={10}
          fill="#9fb0d0"
          transform={`rotate(-90 12 ${height / 2})`}
        >
          {yLabel}
        </text>
      )}
    </svg>
  );
}

// Posterior distribution as a filled area (kernel-free binned density).
export function PosteriorBar({
  samples,
  mean,
  lower,
  upper,
  fiducial,
  color = "#38bdf8",
}: {
  samples: number[];
  mean: number;
  lower: number;
  upper: number;
  fiducial: number;
  color?: string;
}) {
  const { bars, xMin, xMax } = useMemo(() => {
    if (!samples.length) return { bars: [] as number[], xMin: 0, xMax: 1 };
    const lo = Math.min(...samples, fiducial);
    const hi = Math.max(...samples, fiducial);
    const nB = 24;
    const bins = new Array(nB).fill(0);
    for (const s of samples) {
      const idx = Math.min(nB - 1, Math.max(0, Math.floor(((s - lo) / (hi - lo || 1)) * nB)));
      bins[idx]++;
    }
    const max = Math.max(...bins, 1);
    return { bars: bins.map((b) => b / max), xMin: lo, xMax: hi };
  }, [samples, fiducial]);

  const w = 240;
  const h = 64;
  const sx = (v: number) => ((v - xMin) / (xMax - xMin || 1)) * w;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      {/* credible band */}
      <rect x={sx(lower)} y={2} width={Math.max(1, sx(upper) - sx(lower))} height={h - 14} fill={`${color}22`} />
      {bars.map((b, i) => {
        const bw = w / bars.length;
        return (
          <rect
            key={i}
            x={i * bw}
            y={(h - 14) * (1 - b) + 2}
            width={bw - 1}
            height={(h - 14) * b}
            fill={color}
            opacity={0.65}
          />
        );
      })}
      {/* mean */}
      <line x1={sx(mean)} x2={sx(mean)} y1={2} y2={h - 12} stroke="#e2e8f0" strokeWidth={1.5} />
      {/* fiducial */}
      <line
        x1={sx(fiducial)}
        x2={sx(fiducial)}
        y1={2}
        y2={h - 12}
        stroke="#f59e0b"
        strokeWidth={1.5}
        strokeDasharray="3 3"
      />
      <text x={2} y={h - 2} fontSize={8} fill="#7f92b5">
        {fmt(xMin)}
      </text>
      <text x={w - 2} y={h - 2} fontSize={8} fill="#7f92b5" textAnchor="end">
        {fmt(xMax)}
      </text>
    </svg>
  );
}

function fmt(v: number): string {
  const a = Math.abs(v);
  if (a !== 0 && (a < 0.01 || a >= 10000)) return v.toExponential(1);
  if (a >= 100) return v.toFixed(0);
  if (a >= 1) return v.toFixed(2);
  return v.toFixed(3);
}
