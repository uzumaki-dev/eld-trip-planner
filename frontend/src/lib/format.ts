/** Helpers for formatting times, durations, distances. */

export function formatClock(absoluteMinute: number): string {
  const inDay = ((absoluteMinute % 1440) + 1440) % 1440;
  const h = Math.floor(inDay / 60);
  const m = inDay % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function dayIndex(absoluteMinute: number): number {
  return Math.floor(absoluteMinute / 1440) + 1;
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatHours(minutes: number, decimals = 1): string {
  return (minutes / 60).toFixed(decimals);
}

export function formatMiles(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    Math.round(value),
  );
}

export function paddedNumber(value: number, length: number): string {
  return String(value).padStart(length, "0");
}
