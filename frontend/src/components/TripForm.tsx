import { motion } from "motion/react";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/shared/Button";
import { Field } from "@/components/shared/Field";
import { useTripStore } from "@/lib/store";
import type { TripFormValues } from "@/types";

const DEFAULTS: TripFormValues = {
  current_location: "Chicago, IL",
  pickup_location: "Indianapolis, IN",
  dropoff_location: "Dallas, TX",
  cycle_used_hours: 12,
  start_hour: 8,
};

export function TripForm() {
  const submit = useTripStore((s) => s.submit);
  const isLoading = useTripStore((s) => s.isLoading);
  const error = useTripStore((s) => s.error);

  const [values, setValues] = useState<TripFormValues>(() => DEFAULTS);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit({
      ...values,
      cycle_used_hours: Number(values.cycle_used_hours) || 0,
      start_hour: Number(values.start_hour) || 0,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <Field
        label="Current location"
        hint="city, address, or coordinates"
        value={values.current_location}
        onChange={(v) => setValues({ ...values, current_location: v })}
        prefix={<DotIcon className="text-amber-500" />}
        delay={0.05}
        placeholder="e.g. Chicago, IL"
      />
      <Field
        label="Pickup location"
        value={values.pickup_location}
        onChange={(v) => setValues({ ...values, pickup_location: v })}
        prefix={<DotIcon className="text-teal-500" />}
        delay={0.1}
        placeholder="e.g. Indianapolis, IN"
      />
      <Field
        label="Drop-off location"
        value={values.dropoff_location}
        onChange={(v) => setValues({ ...values, dropoff_location: v })}
        prefix={<DotIcon className="text-paper-100" />}
        delay={0.15}
        placeholder="e.g. Dallas, TX"
      />

      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Cycle used"
          hint="0–70"
          type="number"
          inputMode="decimal"
          step={0.5}
          min={0}
          max={70}
          suffix="hrs / 8d"
          value={values.cycle_used_hours}
          onChange={(v) => setValues({ ...values, cycle_used_hours: Number(v) })}
          delay={0.2}
        />
        <Field
          label="Start hour"
          hint="local 24h"
          type="number"
          inputMode="numeric"
          step={1}
          min={0}
          max={23}
          suffix=":00"
          value={values.start_hour}
          onChange={(v) => setValues({ ...values, start_hour: Number(v) })}
          delay={0.25}
        />
      </div>

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-alarm-500/40 bg-alarm-500/10 px-4 py-3 text-sm text-alarm-500"
        >
          {error}
        </motion.div>
      ) : null}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6 }}
        className="flex items-center justify-between gap-4 pt-2"
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-400">
          Property-carrying · 70 / 8 · 55 mph avg
        </p>
        <Button type="submit" disabled={isLoading} loading={isLoading}>
          <span>Plot the run</span>
          <ArrowIcon />
        </Button>
      </motion.div>
    </form>
  );
}

function DotIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-2.5 w-2.5 rounded-full ${className} bg-current`}
    />
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="10" viewBox="0 0 14 10" fill="none" aria-hidden>
      <path
        d="M1 5h11.5M8.5 1l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
