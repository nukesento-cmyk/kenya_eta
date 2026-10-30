"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_OUT_EXPO } from "./motion";
import { Typed } from "./typed";

/**
 * Hero illustration: a traveler's checklist and a business case list, with a
 * thin line between them that pulses every 6 seconds, as if data were moving
 * from one to the other. Drawn in code (no image files), transforms and
 * opacity only. Reduced motion shows the final frame, still.
 */
export function HeroScene() {
  const reduce = !!useReducedMotion();
  const enter = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: EASE_OUT_EXPO },
        };

  return (
    <div aria-hidden="true" className="relative mx-auto h-[25rem] w-full max-w-[34rem] select-none sm:h-[27rem]">
      {/* Soft field behind the cards */}
      <motion.div
        {...(reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.6 } })}
        className="absolute inset-0 rounded-[2rem] bg-[radial-gradient(28rem_18rem_at_30%_30%,var(--app-green-tint),transparent_70%),radial-gradient(26rem_18rem_at_80%_75%,var(--app-navy-tint),transparent_70%)]"
      />

      {/* Connecting line, pulsing once every 6 s */}
      <svg className="absolute inset-0 size-full" viewBox="0 0 540 430" fill="none" preserveAspectRatio="none">
        <path d="M200 175 C 285 175, 270 255, 345 255" stroke="var(--app-line-strong)" strokeWidth="1.5" strokeDasharray="3 5" />
        <motion.path
          d="M200 175 C 285 175, 270 255, 345 255"
          stroke="var(--color-accent)"
          strokeWidth="2"
          strokeLinecap="round"
          {...(reduce
            ? { opacity: 0.6 }
            : {
                initial: { opacity: 0 },
                animate: { opacity: [0, 1, 0] },
                transition: { duration: 1.6, delay: 0.4, repeat: Infinity, repeatDelay: 4.4, ease: "easeInOut" },
              })}
        />
      </svg>

      {/* Traveler's checklist */}
      <motion.div {...enter(0.1)} className="absolute left-0 top-6 w-[58%] sm:top-4">
        <div className="app-card -rotate-2 p-5 shadow-[0_30px_60px_-30px_rgb(15_23_42_/_0.35)]">
          <p className="text-[0.65rem] font-medium uppercase tracking-[0.16em] text-[var(--color-muted-fg)]">Your checklist</p>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-medium">Kenya eTA</span>
            <motion.span
              className="tabular-nums text-[var(--color-muted-fg)]"
              {...(reduce ? {} : { initial: { opacity: 0.4 }, animate: { opacity: 1 }, transition: { delay: 1.2, duration: 0.4 } })}
            >
              72%
            </motion.span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--app-navy-tint)]">
            <motion.div
              className="h-full w-full origin-left rounded-full bg-[var(--color-accent)]"
              {...(reduce
                ? { style: { transform: "scaleX(0.72)" } }
                : { initial: { scaleX: 0.68 }, animate: { scaleX: 0.72 }, transition: { delay: 1.1, duration: 0.8, ease: EASE_OUT_EXPO } })}
            />
          </div>
          <ul className="mt-4 space-y-2.5 text-xs">
            {["Personal details", "Passport"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Tick reduce={reduce} delay={0.7} />
                {t}
              </li>
            ))}
            <li className="flex items-center gap-2 font-medium text-[var(--color-primary)]">
              <span className="size-4 rounded-full border-2 border-[var(--color-primary)]" />
              Travel details
            </li>
          </ul>
          <div className="mt-4 rounded-lg border border-[var(--app-line-strong)] px-3 py-2">
            <p className="text-[0.65rem] text-[var(--color-muted-fg)]">Arrival date in Kenya</p>
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              <motion.span
                className="flex size-5 items-center justify-center rounded-full bg-[var(--app-green-tint)] text-[0.6rem] font-semibold text-[var(--app-green-ink)]"
                {...(reduce ? {} : { initial: { scale: 0.6, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { delay: 1.4, duration: 0.4, ease: EASE_OUT_EXPO } })}
              >
                A
              </motion.span>
              <Typed text="18 / 11 / 2026" immediate delay={1700} speed={70} className="tabular-nums" />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Business case list */}
      <motion.div {...enter(0.2)} className="absolute bottom-4 right-0 w-[60%] sm:bottom-2">
        <div className="app-card rotate-1 p-5 shadow-[0_30px_60px_-30px_rgb(15_23_42_/_0.35)]">
          <div className="flex items-center justify-between">
            <p className="text-[0.65rem] font-medium uppercase tracking-[0.16em] text-[var(--color-muted-fg)]">Team cases</p>
            <div className="flex -space-x-1.5">
              {["MK", "JO", "AW"].map((i, n) => (
                <motion.span
                  key={i}
                  className="flex size-5 items-center justify-center rounded-full border-2 border-[var(--color-bg)] bg-[var(--app-navy-tint)] text-[0.5rem] font-semibold text-[var(--color-primary)]"
                  {...(reduce || n < 2 ? {} : { initial: { opacity: 0, x: 4 }, animate: { opacity: 1, x: 0 }, transition: { delay: 2.2, duration: 0.4 } })}
                >
                  {i}
                </motion.span>
              ))}
            </div>
          </div>
          <ul className="mt-3 divide-y divide-[var(--app-line)] text-xs">
            <li className="flex items-center justify-between py-2">
              <Typed text="Wanjiru K." immediate delay={900} speed={55} />
              <StatusSwap reduce={reduce} />
            </li>
            <li className="flex items-center justify-between py-2">
              <Typed text="David O." immediate delay={1500} speed={55} />
              <Pill tone="green">ready for portal</Pill>
            </li>
            <li className="flex items-center justify-between py-2">
              <Typed text="Amina H." immediate delay={2100} speed={55} />
              <Pill tone="navy">in progress</Pill>
            </li>
          </ul>
        </div>
      </motion.div>
    </div>
  );
}

function Tick({ reduce, delay }: { reduce: boolean; delay: number }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0">
      <circle cx="8" cy="8" r="8" fill="var(--app-green-tint)" />
      <motion.path
        d="M4.5 8.2 7 10.5l4.5-5"
        fill="none"
        stroke="var(--app-green-ink)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...(reduce ? {} : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay, duration: 0.5, ease: EASE_OUT_EXPO } })}
      />
    </svg>
  );
}

function Pill({ tone, children }: { tone: "amber" | "navy" | "green"; children: React.ReactNode }) {
  const cls =
    tone === "amber"
      ? "bg-amber-50 text-amber-800"
      : tone === "green"
        ? "bg-[var(--app-green-tint)] text-[var(--app-green-ink)]"
        : "bg-[var(--app-navy-tint)] text-[var(--color-primary)]";
  return <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${cls}`}>{children}</span>;
}

/** "changes requested" → "under review", crossfading, once after load. */
function StatusSwap({ reduce }: { reduce: boolean }) {
  if (reduce) return <Pill tone="navy">under review</Pill>;
  return (
    <span className="relative inline-grid">
      <motion.span className="col-start-1 row-start-1" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 2, duration: 0.8, ease: "easeInOut" }}>
        <Pill tone="amber">changes requested</Pill>
      </motion.span>
      <motion.span className="col-start-1 row-start-1 justify-self-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 0.8, ease: "easeInOut" }}>
        <Pill tone="navy">under review</Pill>
      </motion.span>
    </span>
  );
}
