"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { STOPS } from "@/lib/voyage";
import { IconChevron } from "../ui/Icons";
import Starship from "./Starship";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Compact journey controls, driven by VoyageRoute's loop:
 * - a pill at the bottom of the screen with the current planet, journey progress, previous /
 *   next and a list to jump to any planet;
 * - on screens too narrow for the margin flight path, a slim vertical rail on the right edge where
 *   the (same, single) starship flies between planet checkpoints.
 */
export default function IslandNavigation({
  active,
  show,
  wide,
  onJump,
  railShip,
  railFill,
  pillFill,
}: {
  active: number;
  show: boolean;
  wide: boolean;
  onJump: (i: number) => void;
  railShip: RefObject<HTMLDivElement | null>;
  railFill: RefObject<HTMLDivElement | null>;
  pillFill: RefObject<HTMLSpanElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const last = STOPS.length - 1;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (i: number) => {
    setOpen(false);
    onJump(Math.min(last, Math.max(0, i)));
  };

  return (
    <>
      {/* vertical voyage rail (tablet + mobile) */}
      {!wide && (
        <div aria-hidden className="pointer-events-none fixed right-1 top-1/2 z-40 h-[min(54vh,440px)] w-5 -translate-y-1/2 sm:right-2">
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/12" />
          <div
            ref={railFill}
            className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 origin-top bg-accent"
            style={{ transform: "scaleY(0)" }}
          />
          {STOPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              onClick={() => go(i)}
              className="pointer-events-auto absolute left-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center"
              style={{ top: `${(i / last) * 100}%` }}
              aria-label={`Fly to ${s.name}`}
            >
              <span
                className={`block rounded-full border transition-all duration-300 ${
                  i <= active
                    ? "h-2 w-2 border-accent bg-accent shadow-[0_0_8px_var(--color-accent)]"
                    : "h-1.5 w-1.5 border-white/30 bg-canvas"
                }`}
              />
            </button>
          ))}
          <div ref={railShip} className="absolute left-1/2 top-0 transition-opacity duration-500 h-9 w-[18px] -translate-x-1/2 -translate-y-1/2">
            <div className="absolute left-1/2 top-1/2 h-[18px] w-[37px] -translate-x-1/2 -translate-y-1/2 rotate-90">
              <Starship className="h-full w-full drop-shadow-[0_2px_4px_rgb(0_0_0/0.6)]" trail={false} />
            </div>
          </div>
        </div>
      )}

      {/* island pill */}
      <AnimatePresence>
        {show && (
          <motion.nav
            ref={box}
            key="islands"
            aria-label="Journey: jump between planets"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 bottom-3 z-40 mx-auto w-fit sm:bottom-4"
          >
            <AnimatePresence>
              {open && (
                <motion.ol
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.22 }}
                  className="glass-strong absolute bottom-full left-1/2 mb-2 w-64 -translate-x-1/2 rounded-2xl p-1.5"
                >
                  {STOPS.map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => go(i)}
                        aria-current={i === active ? "location" : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-white/[0.06] ${
                          i === active ? "text-ink" : "text-muted"
                        }`}
                      >
                        <span className={`font-mono text-[11px] ${i <= active ? "text-accent" : "text-subtle"}`}>{pad(i + 1)}</span>
                        <span className="flex-1">{s.name}</span>
                        {i === active && <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" />}
                      </button>
                    </li>
                  ))}
                </motion.ol>
              )}
            </AnimatePresence>

            <div className="glass-strong flex items-center gap-1 rounded-full p-1">
              <button
                type="button"
                onClick={() => go(active - 1)}
                disabled={active === 0}
                aria-label="Previous planet"
                className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.07] hover:text-ink disabled:opacity-30"
              >
                <IconChevron dir="left" />
              </button>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-label={`Planet ${active + 1} of ${STOPS.length}: ${STOPS[active].name}. Show all planets`}
                className="flex min-w-0 items-center gap-3 rounded-full px-3 py-1.5 transition-colors hover:bg-white/[0.07]"
              >
                <span className="font-mono text-[11px] tabular-nums text-subtle">
                  <span className="text-accent">{pad(active + 1)}</span>/{pad(STOPS.length)}
                </span>
                <span className="flex flex-col items-start gap-1">
                  <span className="max-w-[9.5rem] truncate text-sm font-medium text-ink sm:max-w-none">{STOPS[active].name}</span>
                  <span className="relative block h-0.5 w-full min-w-24 overflow-hidden rounded-full bg-white/10">
                    <span
                      ref={pillFill}
                      className="absolute inset-0 block origin-left rounded-full bg-accent"
                      style={{ transform: "scaleX(0)" }}
                    />
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => go(active + 1)}
                disabled={active === last}
                aria-label="Next planet"
                className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.07] hover:text-ink disabled:opacity-30"
              >
                <IconChevron />
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}
