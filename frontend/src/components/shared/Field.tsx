import { motion } from "motion/react";
import { type ChangeEvent, type ReactNode, useId } from "react";
import clsx from "clsx";

interface FieldProps {
  label: string;
  hint?: string;
  value: string | number;
  onChange(value: string): void;
  type?: "text" | "number";
  placeholder?: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
  step?: number;
  min?: number;
  max?: number;
  delay?: number;
  inputMode?: "text" | "decimal" | "numeric";
}

export function Field({
  label,
  hint,
  value,
  onChange,
  type = "text",
  placeholder,
  prefix,
  suffix,
  step,
  min,
  max,
  delay = 0,
  inputMode,
}: FieldProps) {
  const id = useId();

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay, ease: [0.2, 0.8, 0.2, 1] }}
      className="group relative"
    >
      <label
        htmlFor={id}
        className="flex items-baseline justify-between gap-3 text-[10px] uppercase tracking-[0.2em] text-ink-300 font-mono"
      >
        <span>{label}</span>
        {hint ? (
          <span className="text-ink-400 normal-case tracking-normal">{hint}</span>
        ) : null}
      </label>

      <div
        className={clsx(
          "mt-1.5 flex items-center gap-2 rounded-xl border border-white/5 bg-ink-850/80",
          "px-3.5 py-2.5 backdrop-blur transition-all duration-300",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
          "focus-within:border-amber-500/60 focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_4px_rgba(255,174,69,0.08)]",
          "hover:border-white/10",
        )}
      >
        {prefix ? (
          <span className="text-ink-400 font-mono text-sm">{prefix}</span>
        ) : null}
        <input
          id={id}
          type={type}
          value={value}
          step={step}
          min={min}
          max={max}
          inputMode={inputMode}
          placeholder={placeholder}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          className="w-full bg-transparent text-base font-display text-ink-100 placeholder:text-ink-500 focus:outline-none"
        />
        {suffix ? (
          <span className="text-ink-400 font-mono text-xs uppercase tracking-widest">
            {suffix}
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}
