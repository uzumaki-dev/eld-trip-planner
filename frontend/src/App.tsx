import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import { Hero } from "@/components/Hero";
import { TripView } from "@/components/TripView";
import { useTripStore } from "@/lib/store";

export default function App() {
  const plan = useTripStore((s) => s.plan);
  const isLoading = useTripStore((s) => s.isLoading);
  const utc = useUtcClock();

  return (
    <div className="bg-grain relative min-h-screen overflow-x-hidden bg-ink-950">
      <TopBar utc={utc} />

      <main className="mx-auto max-w-[1280px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        <AnimatePresence mode="wait">
          {plan ? (
            <motion.div key="trip" exit={{ opacity: 0, y: -8 }}>
              <TripView plan={plan} />
            </motion.div>
          ) : (
            <motion.div key="hero" exit={{ opacity: 0, y: -8 }}>
              <Hero />
            </motion.div>
          )}
        </AnimatePresence>

        {isLoading ? <ComputingOverlay /> : null}
      </main>

      <Footer />
    </div>
  );
}

function TopBar({ utc }: { utc: string }) {
  return (
    <header className="relative z-30 mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 pt-6 sm:px-8">
      <div className="flex items-center gap-3">
        <Logo />
        <div className="hidden h-6 w-px bg-white/10 sm:block" />
        <p className="hidden font-mono text-[10px] uppercase tracking-[0.28em] text-ink-300 sm:block">
          Hours-of-Service compliant trip planner
        </p>
      </div>
      <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-300">
        <span className="hidden rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 sm:inline">
          DISPATCH · {utc}
        </span>
        <a
          href="https://www.fmcsa.dot.gov/regulations/hours-service/summary-hours-service-regulations"
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 text-amber-500 transition hover:bg-amber-500/10"
        >
          §395 ↗
        </a>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <a href="/" className="flex items-center gap-2 group">
      <span
        aria-hidden
        className="grid h-7 w-7 place-items-center rounded-lg bg-amber-500 text-ink-950 shadow-[0_8px_18px_-6px_rgba(255,154,26,0.7)] transition-transform group-hover:rotate-[-6deg]"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
          <path
            d="M3 16h2l1-3h12l1 3h2v3H3v-3z M5 13l1.5-6h11L19 13z"
            fill="currentColor"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <div className="leading-none">
        <p className="font-display text-lg tracking-tight text-ink-100">Logbook</p>
        <p className="-mt-0.5 font-mono text-[9px] uppercase tracking-[0.28em] text-ink-400">
          ELD trip planner
        </p>
      </div>
    </a>
  );
}

function ComputingOverlay() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-ink-950/60 backdrop-blur-sm"
    >
      <div className="flex items-center gap-4 rounded-full border border-white/10 bg-ink-900/90 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.22em] text-ink-100 shadow-card">
        <span className="relative flex h-3 w-3">
          <span className="absolute inset-0 animate-ping rounded-full bg-amber-500/60" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" />
        </span>
        Geocoding · Routing · Computing HOS …
      </div>
    </motion.div>
  );
}

function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/5 bg-ink-950/80">
      <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-3 px-5 py-6 text-xs text-ink-400 sm:flex-row sm:items-center sm:px-8">
        <p className="font-mono uppercase tracking-[0.22em]">
          Built with Django · React · Leaflet · OpenRouteService
        </p>
        <p className="font-serif italic">
          For drivers, dispatchers, and people who like clean grids.
        </p>
      </div>
    </footer>
  );
}

function useUtcClock() {
  const [now, setNow] = useState(() => formatUtc(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setNow(formatUtc(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function formatUtc(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
}
