"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_OUT_EXPO, IN_VIEW } from "./motion";

/**
 * Fades a block up (or in from one side) the first time it scrolls into
 * view. With reduced motion it simply renders in its final state.
 */
export function Reveal({
  children,
  from = "up",
  delay = 0,
  distance = 12,
  duration = 0.4,
  className,
  immediate = false,
}: {
  children: React.ReactNode;
  from?: "up" | "left" | "right";
  delay?: number;
  distance?: number;
  duration?: number;
  className?: string;
  /** Animate on page load instead of when scrolled into view. */
  immediate?: boolean;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;

  const offset =
    from === "left" ? { x: -distance } : from === "right" ? { x: distance } : { y: distance };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, ...offset }}
      {...(immediate
        ? { animate: { opacity: 1, x: 0, y: 0 } }
        : { whileInView: { opacity: 1, x: 0, y: 0 }, viewport: IN_VIEW })}
      transition={{ duration, delay, ease: EASE_OUT_EXPO }}
    >
      {children}
    </motion.div>
  );
}
