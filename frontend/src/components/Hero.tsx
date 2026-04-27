import { motion } from "motion/react";

import { TripForm } from "@/components/TripForm";

export function Hero() {
  return (
    <section className="relative grid gap-12 overflow-hidden lg:grid-cols-[minmax(0,_1.05fr)_minmax(0,_0.95fr)] lg:items-center">
      <BackgroundDecor />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative z-10 max-w-xl space-y-7"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.28em] text-ink-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
          ELD Trip Planner · v1
        </p>

        <h1 className="font-display text-5xl leading-[1.02] tracking-tight text-ink-100 sm:text-6xl">
          Plan the run.
          <br />
          <span className="font-serif italic text-ink-300">Draw the logs.</span>
          <br />
          <span className="text-amber-500">Stay legal.</span>
        </h1>

        <p className="max-w-md text-base leading-relaxed text-ink-300">
          A dispatch console for property-carrying drivers. Type three locations
          and how much of your 70 you've burned — get a full FMCSA-compliant run
          plan with a live map and signed daily logs, instantly.
        </p>

        <ul className="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-300 sm:max-w-md">
          <li className="flex items-center gap-2">
            <Tick /> 11/14/30 enforcement
          </li>
          <li className="flex items-center gap-2">
            <Tick /> 1,000-mi fuel cadence
          </li>
          <li className="flex items-center gap-2">
            <Tick /> 70/8 cycle awareness
          </li>
          <li className="flex items-center gap-2">
            <Tick /> Drawn 24-hr grids
          </li>
        </ul>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative z-10"
      >
        <div className="relative rounded-card border border-white/8 bg-ink-900/70 p-6 shadow-card backdrop-blur-xl sm:p-8">
          <div className="absolute inset-0 -z-10 rounded-card bg-gradient-to-br from-amber-500/[0.06] via-transparent to-teal-500/[0.04]" />
          <div className="mb-5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-ink-300">
            <span>Trip parameters</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] text-ink-300">
              POST /api/plan
            </span>
          </div>
          <TripForm />
        </div>
      </motion.div>
    </section>
  );
}

function BackgroundDecor() {
  return (
    <>
      <div className="bg-graph absolute inset-0 -z-10 opacity-60" aria-hidden />
      <div
        aria-hidden
        className="absolute -left-24 top-10 -z-10 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -right-24 bottom-0 -z-10 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl"
      />
      <svg
        aria-hidden
        viewBox="0 0 800 600"
        className="pointer-events-none absolute -right-12 top-12 -z-10 h-[420px] w-[640px] opacity-30 mix-blend-screen"
      >
        <defs>
          <linearGradient id="route-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffae45" />
            <stop offset="100%" stopColor="#4dc9b8" />
          </linearGradient>
        </defs>
        <path
          d="M40 480 C 180 380, 240 460, 340 360 S 520 240, 620 280 S 760 80, 780 60"
          fill="none"
          stroke="url(#route-grad)"
          strokeWidth="2.4"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />
        <circle cx="40" cy="480" r="6" fill="#ffae45" />
        <circle cx="780" cy="60" r="6" fill="#4dc9b8" />
      </svg>
    </>
  );
}

function Tick() {
  return (
    <svg width="11" height="11" viewBox="0 0 14 14" aria-hidden>
      <path
        d="M2 7.5 L6 11 L12 3"
        fill="none"
        stroke="#ffae45"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
