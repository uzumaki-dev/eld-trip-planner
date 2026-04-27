import { motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";

import type { DailyLog, DutyStatus } from "@/types";
import { formatDuration } from "@/lib/format";

interface LogSheetProps {
  log: DailyLog;
  index: number;
}

const ROW_ORDER: DutyStatus[] = ["off_duty", "sleeper", "driving", "on_duty"];
const ROW_LABELS: Record<DutyStatus, { num: string; title: string; sub: string }> = {
  off_duty: { num: "1", title: "Off Duty", sub: "" },
  sleeper:  { num: "2", title: "Sleeper", sub: "Berth" },
  driving:  { num: "3", title: "Driving", sub: "" },
  on_duty:  { num: "4", title: "On Duty", sub: "Not driving" },
};

const VIEW_W = 1100;
const VIEW_H = 280;
const GRID_LEFT = 110;
const GRID_RIGHT = 70;
const GRID_TOP = 30;
const GRID_BOTTOM = 30;

const GRID_W = VIEW_W - GRID_LEFT - GRID_RIGHT;
const GRID_H = VIEW_H - GRID_TOP - GRID_BOTTOM;
const ROW_H = GRID_H / 4;

export function LogSheet({ log, index }: LogSheetProps) {
  const totals = log.totals;

  const path = useMemo(() => buildDutyPath(log), [log]);
  const pathRef = useRef<SVGPathElement | null>(null);

  // Animate the duty status line draw-in once on mount.
  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;
    const length = el.getTotalLength();
    el.style.transition = "none";
    el.style.strokeDasharray = `${length}`;
    el.style.strokeDashoffset = `${length}`;
    // Trigger reflow then animate
    void el.getBoundingClientRect();
    el.style.transition = "stroke-dashoffset 1.6s cubic-bezier(0.65, 0, 0.35, 1)";
    el.style.strokeDashoffset = "0";
  }, [path]);

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, delay: index * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative overflow-hidden rounded-card border border-paper-300/40 bg-paper-50 text-paper-800 shadow-card"
    >
      <div className="absolute inset-0 opacity-[0.04] mix-blend-multiply pointer-events-none"
           style={{
             backgroundImage:
               "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
           }} />

      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-paper-300 px-6 py-4">
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-paper-700">
            Driver's Daily Log · §395.8
          </p>
          <h3 className="font-serif text-2xl italic text-paper-800">
            Day {log.day_index} <span className="font-display not-italic text-base text-paper-700">/ 24-hour record</span>
          </h3>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-paper-700">
          <span className="uppercase tracking-widest">Off Duty <strong className="ml-1.5 text-paper-800">{formatDuration(totals.off_duty)}</strong></span>
          <span className="uppercase tracking-widest">Sleeper <strong className="ml-1.5 text-paper-800">{formatDuration(totals.sleeper)}</strong></span>
          <span className="uppercase tracking-widest">Driving <strong className="ml-1.5 text-paper-800">{formatDuration(totals.driving)}</strong></span>
          <span className="uppercase tracking-widest">On Duty <strong className="ml-1.5 text-paper-800">{formatDuration(totals.on_duty)}</strong></span>
        </div>
      </header>

      <div className="px-6 py-5">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Daily log day ${log.day_index}`}
        >
          {renderRowLabels()}
          {renderHourGrid()}
          {renderRowTotals(totals)}

          <path
            ref={pathRef}
            d={path}
            fill="none"
            stroke="#1a1c24"
            strokeWidth={2.4}
            strokeLinejoin="miter"
            strokeLinecap="square"
            vectorEffect="non-scaling-stroke"
          />

          {/* Remarks tick marks */}
          {log.remarks.map((r, i) => {
            const x = GRID_LEFT + (r.minute / 1440) * GRID_W;
            return (
              <g key={i}>
                <line
                  x1={x}
                  x2={x}
                  y1={GRID_TOP + GRID_H + 4}
                  y2={GRID_TOP + GRID_H + 14}
                  stroke="#1a1c24"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={GRID_TOP + GRID_H + 26}
                  textAnchor="middle"
                  fontSize={9}
                  fontFamily="JetBrains Mono, monospace"
                  fill="#3d3725"
                >
                  {r.text.length > 18 ? `${r.text.slice(0, 16)}…` : r.text}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </motion.article>
  );
}

// ─── SVG helpers ──────────────────────────────────────────────────────────

function renderRowLabels() {
  return (
    <g>
      {ROW_ORDER.map((status, i) => {
        const cy = GRID_TOP + i * ROW_H + ROW_H / 2;
        const meta = ROW_LABELS[status];
        return (
          <g key={status}>
            <text
              x={GRID_LEFT - 12}
              y={cy - 3}
              textAnchor="end"
              fontSize={11}
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight={600}
              fill="#3d3725"
            >
              {meta.num}. {meta.title}
            </text>
            {meta.sub ? (
              <text
                x={GRID_LEFT - 12}
                y={cy + 10}
                textAnchor="end"
                fontSize={9}
                fontFamily="JetBrains Mono, monospace"
                fill="#5e553e"
              >
                {meta.sub}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

function renderHourGrid() {
  const elements: React.ReactElement[] = [];

  // Outer frame
  elements.push(
    <rect
      key="frame"
      x={GRID_LEFT}
      y={GRID_TOP}
      width={GRID_W}
      height={GRID_H}
      fill="none"
      stroke="#3d3725"
      strokeWidth={1}
    />,
  );

  // Row separators
  for (let i = 1; i < 4; i++) {
    elements.push(
      <line
        key={`h-${i}`}
        x1={GRID_LEFT}
        x2={GRID_LEFT + GRID_W}
        y1={GRID_TOP + i * ROW_H}
        y2={GRID_TOP + i * ROW_H}
        stroke="#3d3725"
        strokeWidth={1}
      />,
    );
  }

  // Hour ticks (every hour) + labels at top, half-hour and quarter-hour subticks
  for (let h = 0; h <= 24; h++) {
    const x = GRID_LEFT + (h / 24) * GRID_W;
    const isMajor = h % 3 === 0;
    elements.push(
      <line
        key={`hv-${h}`}
        x1={x}
        x2={x}
        y1={GRID_TOP}
        y2={GRID_TOP + GRID_H}
        stroke={isMajor ? "#3d3725" : "#b9ad84"}
        strokeWidth={isMajor ? 0.8 : 0.5}
        strokeDasharray={isMajor ? undefined : "3 3"}
      />,
    );
    elements.push(
      <text
        key={`hl-${h}`}
        x={x}
        y={GRID_TOP - 8}
        textAnchor="middle"
        fontSize={10}
        fontFamily="JetBrains Mono, monospace"
        fill="#3d3725"
      >
        {hourLabel(h)}
      </text>,
    );
  }

  // Quarter-hour minor ticks inside each row
  for (let i = 0; i < 4; i++) {
    const yTop = GRID_TOP + i * ROW_H;
    const yBot = yTop + ROW_H;
    for (let q = 0; q < 24 * 4; q++) {
      if (q % 4 === 0) continue; // hour line already drawn
      const x = GRID_LEFT + (q / (24 * 4)) * GRID_W;
      const tickH = q % 2 === 0 ? 5 : 3; // half-hour > quarter-hour
      elements.push(
        <line
          key={`tick-${i}-${q}`}
          x1={x}
          x2={x}
          y1={yTop}
          y2={yTop + tickH}
          stroke="#5e553e"
          strokeWidth={0.4}
        />,
        <line
          key={`tick-b-${i}-${q}`}
          x1={x}
          x2={x}
          y1={yBot - tickH}
          y2={yBot}
          stroke="#5e553e"
          strokeWidth={0.4}
        />,
      );
    }
  }

  return <g>{elements}</g>;
}

function renderRowTotals(totals: DailyLog["totals"]) {
  return (
    <g>
      {ROW_ORDER.map((status, i) => {
        const cy = GRID_TOP + i * ROW_H + ROW_H / 2;
        const minutes = totals[status];
        return (
          <g key={status}>
            <text
              x={GRID_LEFT + GRID_W + 12}
              y={cy + 4}
              fontSize={12}
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight={600}
              fill="#1a1c24"
            >
              {formatDuration(minutes)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function hourLabel(h: number): string {
  if (h === 0 || h === 24) return "Mid";
  if (h === 12) return "Noon";
  return String(h);
}

// ─── The duty path ────────────────────────────────────────────────────────
function buildDutyPath(log: DailyLog): string {
  const segments = [...log.segments].sort((a, b) => a.start_minute - b.start_minute);
  if (segments.length === 0) return "";

  const yForStatus = (s: DutyStatus) =>
    GRID_TOP + ROW_ORDER.indexOf(s) * ROW_H + ROW_H / 2;

  const xForMinute = (m: number) => GRID_LEFT + (m / 1440) * GRID_W;

  const cmds: string[] = [];
  const first = segments[0];
  cmds.push(`M ${xForMinute(first.start_minute).toFixed(2)} ${yForStatus(first.status).toFixed(2)}`);

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const y = yForStatus(seg.status);
    const xStart = xForMinute(seg.start_minute);
    const xEnd = xForMinute(seg.end_minute);

    cmds.push(`L ${xStart.toFixed(2)} ${y.toFixed(2)}`);
    cmds.push(`L ${xEnd.toFixed(2)} ${y.toFixed(2)}`);
  }
  return cmds.join(" ");
}
