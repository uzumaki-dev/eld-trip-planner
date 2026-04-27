import { motion } from "motion/react";

import type { TripPlan } from "@/types";
import { formatDuration, formatHours, formatMiles } from "@/lib/format";

interface SummaryProps {
  plan: TripPlan;
}

export function Summary({ plan }: SummaryProps) {
  const stats = [
    {
      label: "Distance",
      value: formatMiles(plan.summary.total_distance_miles),
      unit: "mi",
    },
    {
      label: "Days required",
      value: String(plan.summary.days_required),
      unit: plan.summary.days_required === 1 ? "day" : "days",
    },
    {
      label: "Driving",
      value: formatHours(plan.summary.driving_minutes),
      unit: "h",
    },
    {
      label: "On duty",
      value: formatHours(plan.summary.on_duty_minutes),
      unit: "h",
    },
    {
      label: "Cycle at end",
      value: formatHours(plan.summary.cycle_used_minutes_at_end),
      unit: "/ 70h",
    },
    {
      label: "Total elapsed",
      value: formatDuration(plan.summary.trip_duration_minutes),
      unit: "",
    },
  ];

  return (
    <div className="rounded-card border border-white/5 bg-ink-900/60 p-6 backdrop-blur">
      <div className="flex items-center gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-500">
          Trip log
        </span>
        <span className="h-px flex-1 bg-gradient-to-r from-amber-500/40 to-transparent" />
      </div>
      <h2 className="mt-2 font-display text-2xl text-ink-100">
        {plan.locations.current.label}
        <span className="px-2 text-ink-400">→</span>
        {plan.locations.dropoff.label}
      </h2>
      <p className="mt-1 font-serif italic text-ink-300 text-sm">
        via {plan.locations.pickup.label}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.05, duration: 0.45 }}
            className="space-y-1"
          >
            <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-400">
              {s.label}
            </dt>
            <dd className="flex items-baseline gap-1.5 font-display text-3xl tracking-tight text-ink-100">
              {s.value}
              <span className="font-mono text-[11px] text-ink-300">{s.unit}</span>
            </dd>
          </motion.div>
        ))}
      </dl>
    </div>
  );
}
