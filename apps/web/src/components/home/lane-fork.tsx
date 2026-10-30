"use client";

import { motion, useReducedMotion } from "framer-motion";
import { IN_VIEW } from "./motion";

/**
 * The branch: one line comes down the middle of the page and splits in two,
 * drawing itself as it scrolls into view (desktop only).
 */
export function LaneFork() {
  const reduce = useReducedMotion();
  const draw = reduce
    ? {}
    : {
        initial: { pathLength: 0 },
        whileInView: { pathLength: 1 },
        viewport: IN_VIEW,
        transition: { duration: 1.2, ease: "easeOut" as const },
      };
  return (
    <svg aria-hidden="true" viewBox="0 0 1000 120" preserveAspectRatio="none" className="hidden h-28 w-full md:block" fill="none">
      <motion.path
        d="M500 0 V40 C500 85, 250 70, 250 120 M500 40 C500 85, 750 70, 750 120"
        stroke="var(--app-line-strong)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        {...draw}
      />
    </svg>
  );
}
