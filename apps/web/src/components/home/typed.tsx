"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

/**
 * Text that types itself in, as if someone were filling in the form, the
 * first time it scrolls into view (or on load with `immediate`).
 *
 * - The full text reserves its space from the start, so nothing shifts.
 * - Screen readers get the whole text at once.
 * - Reduced motion: shown complete, no typing.
 */
export function Typed({
  text,
  delay = 0,
  speed = 45,
  immediate = false,
  block = false,
  className = "",
}: {
  text: string;
  /** Milliseconds to wait after coming into view, to type fields in order. */
  delay?: number;
  /** Average milliseconds per character. */
  speed?: number;
  immediate?: boolean;
  /** Use for text that wraps over several lines. */
  block?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);
  const started = immediate || inView;

  useEffect(() => {
    if (reduce || !started) return;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      setCount(i);
      // A little unevenness reads as a person typing, not a machine.
      if (i < text.length) timer = setTimeout(tick, speed * (0.6 + Math.random() * 0.8));
    };
    timer = setTimeout(tick, delay);
    return () => clearTimeout(timer);
  }, [started, reduce, text, delay, speed]);

  const done = reduce || count >= text.length;
  const typing = !reduce && started && count > 0 && !done;

  return (
    <span ref={ref} className={`${block ? "grid" : "inline-grid"} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {text}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {reduce ? text : text.slice(0, count)}
        {typing && (
          <motion.span
            className="ml-px inline-block h-[1.05em] w-px translate-y-[0.15em] bg-current"
            animate={{ opacity: [1, 0] }}
            transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
          />
        )}
      </span>
    </span>
  );
}
