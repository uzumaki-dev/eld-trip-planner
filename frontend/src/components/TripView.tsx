import { motion } from "motion/react";

import { LogSheet } from "@/components/LogSheet";
import { MapView } from "@/components/MapView";
import { StopList } from "@/components/StopList";
import { Summary } from "@/components/Summary";
import { Button } from "@/components/shared/Button";
import { useTripStore } from "@/lib/store";
import type { TripPlan } from "@/types";

interface TripViewProps {
  plan: TripPlan;
}

export function TripView({ plan }: TripViewProps) {
  const reset = useTripStore((s) => s.reset);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-amber-500">
            Dispatch · Plan ready
          </p>
          <h1 className="mt-1 font-display text-3xl text-ink-100 sm:text-4xl">
            <span className="text-ink-200">Run </span>
            <span className="font-serif italic">#{makeRunCode(plan)}</span>
          </h1>
        </div>
        <Button variant="ghost" onClick={reset}>
          ← Plot another
        </Button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,_2fr)_minmax(0,_1fr)] lg:items-stretch">
        <div className="h-[460px] lg:h-[640px]">
          <MapView plan={plan} />
        </div>
        <div className="space-y-6">
          <Summary plan={plan} />
          <StopList stops={plan.stops} />
        </div>
      </div>

      <section className="space-y-4">
        <header className="flex items-baseline justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-teal-500">
              ELD · Daily logs
            </p>
            <h2 className="mt-1 font-display text-2xl text-ink-100">
              {plan.daily_logs.length} sheet{plan.daily_logs.length === 1 ? "" : "s"} ·
              <span className="font-serif italic text-ink-300"> property-carrying / 70-8</span>
            </h2>
          </div>
          <p className="hidden font-mono text-[10px] uppercase tracking-[0.28em] text-ink-400 md:block">
            Drawn from the planner output · 49 CFR §395.8
          </p>
        </header>

        <div className="space-y-5">
          {plan.daily_logs.map((log, i) => (
            <LogSheet key={log.day_index} log={log} index={i} />
          ))}
        </div>
      </section>
    </motion.section>
  );
}

function makeRunCode(plan: TripPlan): string {
  // A reproducible-ish "run number" derived from the trip inputs — purely cosmetic.
  const seed =
    plan.locations.current.label.length * 31 +
    plan.locations.dropoff.label.length * 17 +
    Math.round(plan.summary.total_distance_miles);
  return String(1000 + (seed % 8999)).padStart(4, "0");
}
