"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * "The Approval Orbit": four dots form a square (precision), lines draw
 * between them (verification), then a traveler dot arcs from corner to corner
 * along a dashed flight path, with a stamp pulse and a soft glow on each
 * arrival (approval). With `done`, the dots converge and a check mark draws.
 *
 * Motion rules: one long ease-out, no bounce, one accent colour, 2.4s cycle,
 * 100ms stagger. Reduced motion: a quiet opacity pulse. Always with text.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const HOP_S = 0.6; // four hops: a 2.4s cycle
const SIZE = 64;
const C = SIZE / 2;
// Square corners, clockwise from top left.
const CORNERS = [
  [18, 18],
  [46, 18],
  [46, 46],
  [18, 46],
] as const;
// Each hop bows outward from the square, like a route on a map.
const OUTWARD = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

function hopPath(i: number) {
  const [x1, y1] = CORNERS[i];
  const [x2, y2] = CORNERS[(i + 1) % 4];
  const [ox, oy] = OUTWARD[i];
  const cx = (x1 + x2) / 2 + ox * 13;
  const cy = (y1 + y2) / 2 + oy * 13;
  return { d: `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`, to: [x2, y2] as const };
}

/** Points along a hop's curve, for the traveler dot's keyframes. */
function hopPoints(i: number, n = 10) {
  const [x1, y1] = CORNERS[i];
  const [x2, y2] = CORNERS[(i + 1) % 4];
  const [ox, oy] = OUTWARD[i];
  const qx = (x1 + x2) / 2 + ox * 13;
  const qy = (y1 + y2) / 2 + oy * 13;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    xs.push((1 - t) ** 2 * x1 + 2 * (1 - t) * t * qx + t ** 2 * x2);
    ys.push((1 - t) ** 2 * y1 + 2 * (1 - t) * t * qy + t ** 2 * y2);
  }
  return { xs, ys };
}

export function ApprovalLoader({
  label = "Just a moment…",
  done = false,
  size = "md",
  className = "",
}: {
  /** What's happening, in plain words: "Preparing your application…". */
  label?: string;
  /** Converge and draw the check mark (approval). */
  done?: boolean;
  /** md for a page, sm inline (e.g. beside a button). */
  size?: "sm" | "md";
  className?: string;
}) {
  // Only after mounting: the server can't know the preference, and the first
  // render must match it.
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reduce = mounted && !!prefersReduced;
  const [hop, setHop] = useState(0);
  const [slow, setSlow] = useState(false);
  const px = size === "sm" ? 36 : 64;

  useEffect(() => {
    if (reduce || done) return;
    // Hops start once the square and its lines are in (~1.2s).
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      setHop((h) => h + 1);
      interval = setInterval(() => setHop((h) => h + 1), HOP_S * 1000);
    }, 1200);
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [reduce, done]);

  // Long waits get a reassuring hint instead of feeling stuck.
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [done]);

  const current = (hop + 3) % 4; // the hop just started
  const { d } = hopPath(current);
  const points = hopPoints(current);
  const arrived = hop > 0 ? hopPath(current).to : null;

  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-3 text-center ${className}`}>
      <motion.svg
        aria-hidden="true"
        width={px}
        height={px}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="overflow-visible"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        {/* Faint grid, breathing; it drifts a little against the traveler (parallax). */}
        <motion.g
          stroke="var(--color-primary)"
          strokeWidth={0.4}
          animate={
            reduce
              ? { opacity: 0.08 }
              : {
                  opacity: [0.06, 0.12, 0.06],
                  x: OUTWARD[current][0] * -1.5,
                  y: OUTWARD[current][1] * -1.5,
                }
          }
          transition={{ opacity: { duration: 2.4, repeat: Infinity, ease: "easeInOut" }, x: { duration: HOP_S, ease: EASE }, y: { duration: HOP_S, ease: EASE } }}
        >
          {[10, 22, 32, 42, 54].map((v) => (
            <g key={v}>
              <line x1={v} y1={4} x2={v} y2={60} />
              <line x1={4} y1={v} x2={60} y2={v} />
            </g>
          ))}
        </motion.g>

        {reduce ? (
          // Reduced motion: the square, gently pulsing. No travel.
          <motion.g animate={{ opacity: [0.45, 1, 0.45] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
            {CORNERS.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={3.2} fill={i === 0 ? "var(--color-accent)" : "var(--color-primary)"} />
            ))}
          </motion.g>
        ) : done ? (
          <>
            {/* Completion: dots converge, the check draws. */}
            {CORNERS.map(([x, y], i) => (
              <motion.circle
                key={i}
                r={3}
                fill="var(--color-primary)"
                initial={{ cx: x, cy: y, opacity: 1 }}
                animate={{ cx: C, cy: C, opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: i * 0.08 }}
              />
            ))}
            <motion.circle
              cx={C}
              cy={C}
              fill="var(--color-accent)"
              initial={{ r: 0, opacity: 0.25 }}
              animate={{ r: 20, opacity: 0.12 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
            />
            <motion.path
              d="M22 33 L29 40 L43 25"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.45 }}
            />
          </>
        ) : (
          <motion.g
            // Breathing: 1.0 → 1.04, slow.
            style={{ originX: "50%", originY: "50%" }}
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          >
            {/* Verification lines, drawn once after the dots arrive. */}
            {CORNERS.map(([x1, y1], i) => {
              const [x2, y2] = CORNERS[(i + 1) % 4];
              return (
                <motion.line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--color-primary)"
                  strokeOpacity={0.25}
                  strokeWidth={1}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, ease: EASE, delay: 0.4 + i * 0.1 }}
                />
              );
            })}

            {/* The square of dots, staggered in. */}
            {CORNERS.map(([x, y], i) => (
              <motion.circle
                key={i}
                cx={x}
                cy={y}
                r={3}
                fill="var(--color-primary)"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: EASE, delay: i * 0.1 }}
              />
            ))}

            {hop > 0 && (
              <>
                {/* The flight path for this hop. */}
                <motion.path
                  key={`path-${hop}`}
                  d={d}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  initial={{ pathLength: 0, opacity: 0.6 }}
                  animate={{ pathLength: 1, opacity: [0.6, 0.6, 0] }}
                  transition={{ duration: HOP_S, ease: EASE }}
                />
                {/* The traveler. */}
                <motion.circle
                  key={`traveler-${hop}`}
                  r={3.4}
                  fill="var(--color-accent)"
                  initial={{ cx: points.xs[0], cy: points.ys[0] }}
                  animate={{ cx: points.xs, cy: points.ys }}
                  transition={{ duration: HOP_S, ease: EASE }}
                  style={{ filter: "drop-shadow(0 0 3px var(--color-accent))" }}
                />
                {/* Arrival: stamp ripple and glow. */}
                {arrived && (
                  <>
                    <motion.circle
                      key={`stamp-${hop}`}
                      cx={arrived[0]}
                      cy={arrived[1]}
                      fill="none"
                      stroke="var(--color-accent)"
                      strokeWidth={1}
                      initial={{ r: 3, opacity: 0 }}
                      animate={{ r: [3, 3, 11], opacity: [0, 0.7, 0] }}
                      transition={{ duration: HOP_S * 1.4, ease: EASE, times: [0, 0.55, 1] }}
                    />
                    <motion.circle
                      key={`glow-${hop}`}
                      cx={arrived[0]}
                      cy={arrived[1]}
                      fill="var(--color-accent)"
                      initial={{ r: 4, opacity: 0 }}
                      animate={{ r: [4, 4, 7], opacity: [0, 0.25, 0] }}
                      transition={{ duration: HOP_S * 1.2, ease: EASE, times: [0, 0.55, 1] }}
                    />
                  </>
                )}
              </>
            )}
          </motion.g>
        )}
      </motion.svg>

      <p className={size === "sm" ? "text-xs text-[var(--color-muted-fg)]" : "text-sm text-[var(--color-muted-fg)]"}>{label}</p>
      {slow && !done && size === "md" && (
        <p className="max-w-xs text-xs text-[var(--color-muted-fg)]">Still working. This can take a few seconds; there&apos;s no need to refresh.</p>
      )}
    </div>
  );
}

/** A page-sized loading state: the loader, centred, with breathing room. */
export function PageLoader({ label, padded = false }: { label?: string; padded?: boolean }) {
  return (
    <div className={`flex min-h-[40vh] w-full items-center justify-center ${padded ? "p-8" : ""}`}>
      <ApprovalLoader label={label} />
    </div>
  );
}
