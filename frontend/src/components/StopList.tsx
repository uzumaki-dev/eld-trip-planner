import { motion } from "motion/react";
import clsx from "clsx";

import type { Stop, StopKind } from "@/types";
import { formatClock, formatDuration } from "@/lib/format";

interface StopListProps {
  stops: Stop[];
}

const KIND_META: Record<StopKind, { name: string; tone: string; ring: string }> = {
  origin:      { name: "Trip start",   tone: "text-amber-500",  ring: "ring-amber-500/40" },
  pickup:      { name: "Pickup",       tone: "text-teal-500",   ring: "ring-teal-500/40" },
  dropoff:     { name: "Drop-off",     tone: "text-paper-100",  ring: "ring-white/30" },
  fuel:        { name: "Fuel stop",    tone: "text-amber-500",  ring: "ring-amber-500/30" },
  break:       { name: "30-min break", tone: "text-ink-200",    ring: "ring-white/15" },
  rest:        { name: "10-hour rest", tone: "text-ink-300",    ring: "ring-white/15" },
  restart:     { name: "34h restart",  tone: "text-alarm-500",  ring: "ring-alarm-500/40" },
  destination: { name: "Trip end",     tone: "text-teal-500",   ring: "ring-teal-500/40" },
  stop:        { name: "Stop",         tone: "text-ink-200",    ring: "ring-white/10" },
};

export function StopList({ stops }: StopListProps) {
  return (
    <div className="rounded-card border border-white/5 bg-ink-900/60 p-6 backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-teal-500">
          Stop manifest
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-400">
          {stops.length} entries
        </span>
      </div>

      <ol className="mt-5 space-y-3">
        {stops.map((stop, i) => {
          const meta = KIND_META[stop.kind] ?? KIND_META.stop;
          const day = Math.floor(stop.minute / 1440) + 1;
          const last = i === stops.length - 1;
          return (
            <motion.li
              key={`${stop.minute}-${i}`}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 * i, duration: 0.45 }}
              className="relative flex items-start gap-3 rounded-xl border border-white/5 bg-ink-850/60 p-3.5"
            >
              {!last ? (
                <span
                  aria-hidden
                  className="absolute left-[26px] top-12 h-[calc(100%-12px)] w-px bg-gradient-to-b from-white/15 to-transparent"
                />
              ) : null}
              <span
                className={clsx(
                  "relative z-10 mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full",
                  "ring-2 ring-offset-2 ring-offset-ink-850",
                  meta.ring,
                  "bg-ink-950 font-mono text-[9px] uppercase tracking-tighter",
                  meta.tone,
                )}
              >
                {String(i + 1).padStart(2, "0")}
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={clsx("font-display text-sm leading-tight", meta.tone)}>
                    {meta.name}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ink-300">
                    D{day} · {formatClock(stop.minute)}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-300" title={stop.subtitle}>
                  {stop.subtitle}
                </p>
                {stop.duration_minutes > 0 ? (
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-ink-400">
                    duration · {formatDuration(stop.duration_minutes)}
                  </p>
                ) : null}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
