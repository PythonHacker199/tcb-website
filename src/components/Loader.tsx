"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { SCENES } from "./loader/scenes";

/** Time each team scene stays on screen in the full intro. */
const SCENE_MS = 1150;
/** Repeat visits in the same tab: just Byte and a quick count to 100. */
const QUICK_MS = 1000;
const EASE = [0.22, 1, 0.36, 1] as const;

type Mode = "pending" | "full" | "quick" | "still";

function Check() {
  return (
    <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden>
      <path d="M2.5 6.4 4.9 8.6 9.5 3.6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Intro screen, drawn in code: a card that walks through the club's teams (tech, graphics,
 * content, events, socials) and ends with Byte waving, with a % counter, team chips and a
 * progress bar. First visit in a tab: about 7.4 s. Repeat visits: about 1.2 s with Byte only.
 * Reduced motion: a short logo fade. Always skippable.
 */
export default function Loader() {
  const [mode, setMode] = useState<Mode>("pending");
  const [step, setStep] = useState(0); // number of scenes finished
  const [done, setDone] = useState(false);
  const pct = useMotionValue(0);
  const pctText = useTransform(pct, (v) => String(Math.round(v)));
  const barWidth = useTransform(pct, (v) => `${v}%`);

  const finish = useCallback(() => {
    setDone(true);
    sessionStorage.setItem("tcb-booted", "1");
  }, []);

  // Decide what to show, and keep the page from scrolling until the intro is gone.
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = Boolean(sessionStorage.getItem("tcb-booted"));
    // Deciding on the client avoids a hydration mismatch; the server renders the plain cover.
    // A timer (not rAF) so this still runs when the site opens in a background tab.
    const id = setTimeout(() => setMode(reduce ? "still" : seen ? "quick" : "full"), 0);
    return () => {
      clearTimeout(id);
      root.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (done) document.documentElement.style.overflow = "";
  }, [done]);

  // Run the timeline. Timers decide when things end, so a hidden tab still finishes.
  useEffect(() => {
    if (mode === "pending") return;
    if (mode === "still") {
      const t = setTimeout(finish, 400);
      return () => clearTimeout(t);
    }
    const full = mode === "full";
    const total = full ? SCENE_MS * SCENES.length : QUICK_MS;
    const count = animate(pct, 100, { duration: total / 1000, ease: full ? "linear" : [0.3, 0, 0.2, 1] });
    const timers = full ? SCENES.map((_, i) => setTimeout(() => setStep(i + 1), SCENE_MS * (i + 1))) : [];
    const end = setTimeout(finish, total + (full ? 450 : 250));
    return () => {
      count.stop();
      timers.forEach(clearTimeout);
      clearTimeout(end);
    };
  }, [mode, finish, pct]);

  const index = mode === "full" ? Math.min(step, SCENES.length - 1) : SCENES.length - 1;
  const scene = SCENES[index];
  const showStage = mode === "full" || mode === "quick";

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          id="tcb-loader"
          key="loader"
          initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
          exit={{ clipPath: "inset(0% 0% 100% 0%)" }}
          transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-canvas"
          role="status"
          aria-live="polite"
          aria-label="Loading The CodeBreakers website"
        >
          <noscript>
            <style>{"#tcb-loader{display:none!important}"}</style>
          </noscript>

          {/* Faint grid and a soft azure glow behind everything. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(rgb(255 255 255 / 0.035) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.035) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              maskImage: "radial-gradient(ellipse at center, #000 30%, transparent 75%)",
              WebkitMaskImage: "radial-gradient(ellipse at center, #000 30%, transparent 75%)",
            }}
          />
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-azure/50 blur-[120px]" />

          {mode === "still" && (
            <div className="relative flex flex-col items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl border border-accent/30 bg-azure font-mono text-base font-bold text-accent">
                {"</>"}
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-subtle">The CodeBreakers</span>
            </div>
          )}

          {showStage && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE }}
              className="relative flex flex-col gap-4 sm:gap-5"
              style={{ width: "max(280px, min(92vw, 680px, calc((100svh - 240px) * 16 / 9)))" }}
            >
              {/* header */}
              <div className="flex items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/30 bg-azure font-mono text-sm font-bold text-accent">
                    {"</>"}
                  </span>
                  <div className="leading-none">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-subtle">The</p>
                    <p className="mt-1 font-display text-xl font-semibold text-ink sm:text-2xl">CodeBreakers</p>
                    <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.24em] text-accent/80">Preparing your visit</p>
                  </div>
                </div>
                <p className="font-mono text-4xl font-semibold tabular-nums leading-none text-ink sm:text-5xl">
                  <motion.span>{pctText}</motion.span>
                  <span className="text-accent">%</span>
                </p>
              </div>

              {/* stage */}
              <div
                className="relative aspect-[16/9] w-full overflow-hidden rounded-[26px] border border-white/12 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.7)]"
                style={{
                  background:
                    "radial-gradient(110% 80% at 50% 100%, rgb(59 123 227 / 0.2), transparent 60%), radial-gradient(80% 70% at 50% 0%, rgb(59 123 227 / 0.07), transparent 70%), linear-gradient(180deg, #0f1b26, #0b141d)",
                }}
              >
                <svg viewBox="0 0 480 270" className="absolute inset-0 h-full w-full" aria-hidden>
                  <AnimatePresence initial={false}>
                    <motion.g
                      key={scene.key}
                      initial={{ opacity: 0, x: 28 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -28 }}
                      transition={{ duration: 0.45, ease: EASE }}
                    >
                      {scene.art}
                    </motion.g>
                  </AnimatePresence>
                </svg>
                <span className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/25 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/70 backdrop-blur-sm">
                  {String(index + 1).padStart(2, "0")} · {scene.label}
                </span>
              </div>

              {/* caption + team chips */}
              <div className="flex flex-col items-center gap-3">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={scene.key}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="text-sm text-muted"
                  >
                    {scene.caption}
                  </motion.p>
                </AnimatePresence>
                {mode === "full" && (
                  <ol className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                    {SCENES.map((s, i) => {
                      const state = i < step ? "done" : i === step ? "active" : "todo";
                      return (
                        <li
                          key={s.key}
                          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] transition-colors duration-300 sm:text-[10px] ${
                            state === "done"
                              ? "border-accent bg-accent text-[#06222a]"
                              : state === "active"
                                ? "border-accent/50 bg-accent/10 text-ink"
                                : "border-white/10 text-subtle"
                          }`}
                        >
                          {state === "done" ? (
                            <Check />
                          ) : state === "active" ? (
                            <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-accent/25 border-t-accent" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                          )}
                          {s.label}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>

              {/* progress */}
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-inset ring-white/5">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-[#0fa9aa] to-accent" style={{ width: barWidth }} />
              </div>
            </motion.div>
          )}

          <button
            type="button"
            onClick={finish}
            className="absolute bottom-6 right-6 rounded-md px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-subtle transition hover:bg-white/5 hover:text-ink"
          >
            Skip intro →
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
