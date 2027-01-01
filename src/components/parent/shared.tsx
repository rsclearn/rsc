"use client";
/** Small shared pieces for the parent portal. */
import * as React from "react";
import { cn } from "@/lib/utils";

export function Sparkline({
  values,
  className,
  label,
}: {
  values: number[];
  className?: string;
  label?: string;
}) {
  if (values.length < 2)
    return (
      <span className={cn("text-xs text-slate", className)} aria-label={label}>
        Not enough tests yet
      </span>
    );
  const w = 120,
    h = 36,
    pad = 4;
  const pts = values.map(
    (v, i) =>
      [
        pad + (i * (w - pad * 2)) / (values.length - 1),
        h - pad - (v / 100) * (h - pad * 2),
      ] as const,
  );
  const d = pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-9 w-[120px]", className)}
      role="img"
      aria-label={label ?? `Trend: ${values.join("%, ")}%`}
    >
      <path
        d={d}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill="var(--coral)" />
    </svg>
  );
}

export function useDownload() {
  return React.useCallback(
    (filename: string, content: string, type = "application/json") => {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    [],
  );
}
