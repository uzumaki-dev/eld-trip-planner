import { motion } from "motion/react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "ref"> {
  children: ReactNode;
  variant?: "primary" | "ghost";
  loading?: boolean;
}

export function Button({
  children,
  variant = "primary",
  loading = false,
  className,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: 0.985 }}
      whileHover={{ y: -1 }}
      transition={{ duration: 0.15 }}
      {...(rest as React.ComponentProps<typeof motion.button>)}
      className={clsx(
        "relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-full",
        "px-6 py-3 font-mono text-xs uppercase tracking-[0.22em] transition-colors",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        variant === "primary" &&
          "bg-amber-500 text-ink-950 hover:bg-amber-600 shadow-[0_18px_40px_-18px_rgba(255,154,26,0.6)]",
        variant === "ghost" &&
          "border border-white/10 bg-white/[0.02] text-ink-100 hover:bg-white/5",
        className,
      )}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
          <span>Computing</span>
        </span>
      ) : (
        children
      )}
    </motion.button>
  );
}
