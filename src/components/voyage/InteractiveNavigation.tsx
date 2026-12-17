"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { CHART_H, CHART_W, ROUTE_D, STOP_T, ZONES, routeAt } from "@/lib/route";
import { STOPS } from "@/lib/voyage";
import { IconChevron } from "../ui/Icons";

const pad = (n: number) => String(n).padStart(2, "0");
const STOP_PTS = STOP_T.map((t) => routeAt(t));

/**
 * Every voyage chart on the page registers its live elements here; VoyageController moves the
 * ship marker and the sailed part of the route on its tick, so charts never measure the scroll.
 */
export const chartLive = new Set<{ marker: SVGGElement | null; sailed: SVGPathElement | null }>();

/** The destination the reader is at, as VoyageController announces it (for charts outside it). */
export const STOP_EVENT = "tcb:voyage-stop";
let current = 0;
export function announceStop(i: number) {
  current = i;
  window.dispatchEvent(new CustomEvent(STOP_EVENT, { detail: i }));
}
export function useActiveStop() {
  const [active, setActive] = useState(current);
  useEffect(() => {
    const on = (e: Event) => setActive((e as CustomEvent<number>).detail);
    window.addEventListener(STOP_EVENT, on);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(current);
    return () => window.removeEventListener(STOP_EVENT, on);
  }, []);
  return active;
}

/**
 * The sea chart: the same S-route the ship sails, its three zones and eight destinations, with an
 * arrow marking where the ship is. Destinations are buttons when `onJump` is given.
 */
export function VoyageChart({
  active,
  onJump,
  className = "",
  labels = true,
}: {
  active: number;
  onJump?: (i: number) => void;
  className?: string;
  labels?: boolean;
}) {
  const marker = useRef<SVGGElement>(null);
  const sailed = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const entry = { marker: marker.current, sailed: sailed.current };
    chartLive.add(entry);
    return () => {
      chartLive.delete(entry);
    };
  }, []);

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className={className} role="group" aria-label="Voyage chart">
      {/* zone bands */}
      {[0, 1, 2].map((z) => (
        <rect key={z} x="12" y={22 + z * 205} width={CHART_W - 24} height="186" rx="18" className="fill-white/[0.025] stroke-white/[0.06]" />
      ))}
      {labels &&
        ZONES.map((z, i) => (
          <text
            key={z.name}
            x={z.x}
            y={z.y}
            textAnchor={i === 1 ? "end" : "start"}
            className="fill-subtle font-mono text-[18px] uppercase tracking-[0.2em]"
          >
            {z.name}
          </text>
        ))}
      <path d={ROUTE_D} pathLength={1} fill="none" className="stroke-white/20" strokeWidth="3" strokeDasharray="0.006 0.006" />
      <path
        ref={sailed}
        d={ROUTE_D}
        pathLength={1}
        fill="none"
        className="stroke-accent"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="0 1"
      />
      {STOPS.map((s, i) => {
        const p = STOP_PTS[i];
        const reached = i <= active;
        const dot = (
          <>
            <circle cx={p.x} cy={p.y} r={i === active ? 15 : 10} className={reached ? "fill-accent/20" : "fill-transparent"} />
            <circle
              cx={p.x}
              cy={p.y}
              r={i === active ? 7.5 : 6}
              className={reached ? "fill-accent stroke-highlight" : "fill-canvas stroke-white/40"}
              strokeWidth="2"
            />
            {labels && (
              <text
                x={p.x}
                y={p.y + (i === 3 || i === 4 ? -24 : 34)}
                textAnchor="middle"
                className={`font-mono text-[17px] ${i === active ? "fill-ink" : "fill-muted"}`}
              >
                {pad(i + 1)} {s.short}
              </text>
            )}
          </>
        );
        return onJump ? (
          <g
            key={s.id}
            role="button"
            tabIndex={0}
            aria-label={`Sail to ${s.name}`}
            aria-current={i === active ? "location" : undefined}
            onClick={() => onJump(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onJump(i);
              }
            }}
            className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-highlight [&:focus-visible>circle:first-child]:[stroke-width:2px]"
          >
            {dot}
          </g>
        ) : (
          <g key={s.id}>{dot}</g>
        );
      })}
      {/* the ship marker: an arrow, so there is only ever one ship */}
      <g ref={marker} transform={`translate(${STOP_PTS[0].x} ${STOP_PTS[0].y})`}>
        <circle r="20" className="fill-accent/15" />
        <path d="M14 0 L-9 -10 L-4 0 L-9 10 Z" className="fill-highlight" />
      </g>
    </svg>
  );
}

/**
 * The voyage map navigation: a pill at the bottom of the screen with the current destination,
 * journey progress and previous / next; opening it shows the chart, where any destination is one
 * click away. Hidden while the Grand Prix has the screen.
 */
export default function InteractiveNavigation({
  active,
  show,
  onJump,
  pillFill,
}: {
  active: number;
  show: boolean;
  onJump: (i: number) => void;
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
    <AnimatePresence onExitComplete={() => setOpen(false)}>
      {show && (
        <motion.nav
          ref={box}
          key="voyage-nav"
          aria-label="Voyage: sail between destinations"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-3 z-40 mx-auto w-fit sm:bottom-4"
        >
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.22 }}
                className="glass-strong absolute bottom-full left-1/2 mb-2 w-[min(92vw,560px)] -translate-x-1/2 rounded-2xl p-3"
              >
                <p className="mb-1 flex items-center justify-between px-1 font-mono text-[11px] uppercase tracking-[0.2em] text-subtle">
                  <span>Voyage chart</span>
                  <span>Choose a destination</span>
                </p>
                <VoyageChart active={active} onJump={go} className="block h-auto w-full" />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="glass-strong flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => go(active - 1)}
              disabled={active === 0}
              aria-label="Previous destination"
              className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.07] hover:text-ink disabled:opacity-30"
            >
              <IconChevron dir="left" />
            </button>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={`Scene ${active + 1} of ${STOPS.length}: ${STOPS[active].name}. Open the voyage chart`}
              className="flex min-w-0 items-center gap-3 rounded-full px-3 py-1.5 transition-colors hover:bg-white/[0.07]"
            >
              <span className="font-mono text-[11px] tabular-nums text-subtle">
                <span className="text-accent">{pad(active + 1)}</span>/{pad(STOPS.length)}
              </span>
              <span className="flex flex-col items-start gap-1">
                <span className="max-w-[9.5rem] truncate text-sm font-medium text-ink sm:max-w-none">{STOPS[active].name}</span>
                <span className="relative block h-0.5 w-full min-w-24 overflow-hidden rounded-full bg-white/10">
                  <span ref={pillFill} className="absolute inset-0 block origin-left rounded-full bg-accent" style={{ transform: "scaleX(0)" }} />
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => go(active + 1)}
              disabled={active === last}
              aria-label="Next destination"
              className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.07] hover:text-ink disabled:opacity-30"
            >
              <IconChevron />
            </button>
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
