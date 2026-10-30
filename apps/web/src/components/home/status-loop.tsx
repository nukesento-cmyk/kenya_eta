"use client";

import { motion, useReducedMotion } from "framer-motion";

/** A status pill gently alternating between two states (rev.md: 800 ms, looping). */
export function StatusLoop() {
  const reduce = useReducedMotion();
  const pill = "col-start-1 row-start-1 justify-self-end rounded-full px-2 py-0.5 text-[0.65rem] font-medium";
  if (reduce) return <span className={`${pill} bg-[var(--app-navy-tint)] text-[var(--color-primary)]`}>under review</span>;
  const loop = { duration: 0.8, repeat: Infinity, repeatType: "reverse" as const, repeatDelay: 2.4, ease: "easeInOut" as const };
  return (
    <span className="inline-grid">
      <motion.span className={`${pill} bg-amber-50 text-amber-800`} animate={{ opacity: [1, 0] }} transition={loop}>
        changes requested
      </motion.span>
      <motion.span className={`${pill} bg-[var(--app-navy-tint)] text-[var(--color-primary)]`} animate={{ opacity: [0, 1] }} transition={loop}>
        under review
      </motion.span>
    </span>
  );
}
