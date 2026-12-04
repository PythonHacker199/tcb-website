"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { scrollToId } from "@/lib/scroll";
import {
  ROUTE_MIN_WIDTH,
  SHIP_LINE,
  STOPS,
  activeStop,
  buildRoute,
  journey,
  lengthAtY,
  pointAt,
  type Route,
  type StopBox,
} from "@/lib/voyage";
import IslandNavigation from "./IslandNavigation";
import Starship from "./Starship";

/** Ship sprite on the route: the viewBox is 122 × 60 with the ship's centre at (82, 30). */
const SHIP_SCALE = 0.76;

/** One planet of the route: a small world with an orbit ring and a beacon that lights up as the ship approaches. */
function DigitalIsland({
  index,
  name,
  side,
  onClick,
  setRef,
}: {
  index: number;
  name: string;
  side: "left" | "right" | "center";
  onClick: () => void;
  setRef: (el: HTMLButtonElement | null) => void;
}) {
  const labelSide =
    side === "left"
      ? "left-full top-1/2 ml-1 -translate-y-1/2"
      : side === "right"
        ? "right-full top-1/2 mr-1 -translate-y-1/2"
        : "left-1/2 top-full mt-1 -translate-x-1/2";
  const id = `planet-${index}`;
  return (
    <button
      ref={setRef}
      type="button"
      tabIndex={-1}
      onClick={onClick}
      data-state="ahead"
      className="voyage-island group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 p-1"
      aria-label={`Fly to ${name}`}
    >
      <svg viewBox="0 0 64 64" className="h-14 w-14 overflow-visible" aria-hidden>
        <defs>
          <radialGradient id={id} cx="0.36" cy="0.32" r="0.75">
            <stop offset="0" stopColor="var(--color-accent)" />
            <stop offset="0.55" stopColor="var(--color-azure-2)" />
            <stop offset="1" stopColor="var(--color-canvas)" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="22" className="voyage-island-glow fill-accent/25" />
        {/* back half of the orbit ring, the planet, then the front half */}
        <path d="M6 33 A26 7 -14 0 1 58 31" className="fill-none stroke-accent/35" strokeWidth="1.2" />
        <circle cx="32" cy="32" r="14" fill={`url(#${id})`} className="stroke-accent/60" strokeWidth="0.8" />
        <path d="M21 27 Q32 24 43 28 M19 34 Q32 31 45 35" className="fill-none stroke-ink/15" strokeWidth="0.8" />
        <path d="M6 33 A26 7 -14 0 0 58 31" className="fill-none stroke-accent/80" strokeWidth="1.3" />
        {/* beacon */}
        <circle cx="53" cy="16" r="6.5" className="voyage-beacon-halo fill-highlight/25" />
        <circle cx="53" cy="16" r="2.8" className="voyage-beacon fill-highlight" />
      </svg>
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-mono text-[9px] font-semibold text-ink/80">
        {String(index).padStart(2, "0")}
      </span>
      <span
        className={`glass pointer-events-none absolute whitespace-nowrap rounded-full px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${labelSide}`}
      >
        {name}
      </span>
    </button>
  );
}

/**
 * The journey controller. One loop reads the scroll position and drives everything that
 * depends on it: the starship on the flight path (wide screens), the lit part of the path, the
 * planet beacons, the compact planet navigation, the vertical rail used on smaller screens and
 * the shared `journey` state the 3D universe flies by. One route, one ship, one source of progress.
 */
export default function VoyageRoute() {
  const [route, setRoute] = useState<Route | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [wide, setWide] = useState(false);
  const [active, setActive] = useState(0);
  const [showNav, setShowNav] = useState(false);

  const routeRef = useRef<Route | null>(null);
  const islandYs = useRef<number[]>([]);
  const islandEls = useRef<(HTMLButtonElement | null)[]>([]);
  const ship = useRef<HTMLDivElement>(null);
  const revealOuter = useRef<HTMLDivElement>(null);
  const revealInner = useRef<HTMLDivElement>(null);
  const railShip = useRef<HTMLDivElement>(null);
  const railFill = useRef<HTMLDivElement>(null);
  const pillFill = useRef<HTMLSpanElement>(null);

  // Measure the sections and rebuild the route whenever the layout changes.
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${ROUTE_MIN_WIDTH}px)`);
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const sy = window.scrollY;
        let prev: StopBox = { top: 0, bottom: 0, padTop: 0, padBottom: 0 };
        const boxes = STOPS.map((s) => {
          const el = document.getElementById(s.id);
          if (!el) return prev;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          prev = {
            top: r.top + sy,
            bottom: r.bottom + sy,
            padTop: parseFloat(cs.paddingTop) || 0,
            padBottom: parseFloat(cs.paddingBottom) || 0,
          };
          return prev;
        });
        const w = document.documentElement.clientWidth;
        const r = buildRoute(boxes, w);
        routeRef.current = r;
        islandYs.current = r.islands.map((i) => i.y);
        setRoute(r);
        setSize({ w, h: Math.ceil(r.endY + 120) });
        setWide(mq.matches);
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    mq.addEventListener("change", measure);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener("change", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  // The single animation loop.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let s = -1;
    let dir = 1;
    let angle = Math.PI / 2;
    let lastReveal = -1;
    let lastActive = -1;
    let lastShow = false;
    let lastRacing = false;
    const states: string[] = [];

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const reading = sy + vh * SHIP_LINE;
      const ys = islandYs.current;

      // Which island we're at, and progress between islands (for the rail and the pill).
      if (ys.length) {
        const idx = activeStop(ys, reading);
        if (idx !== lastActive) {
          lastActive = idx;
          setActive(idx);
        }
        const n = ys.length;
        let f = 0;
        if (reading >= ys[n - 1]) f = 1;
        else if (reading > ys[0]) {
          const span = Math.max(ys[idx + 1] - ys[idx], 1);
          f = (idx + Math.min(1, Math.max(0, (reading - ys[idx]) / span))) / (n - 1);
        }
        journey.f = f * (n - 1);
        if (railShip.current) railShip.current.style.top = `${(f * 100).toFixed(2)}%`;
        if (railFill.current) railFill.current.style.transform = `scaleY(${f.toFixed(4)})`;
        if (pillFill.current) pillFill.current.style.transform = `scaleX(${f.toFixed(4)})`;
      }

      // Show the compact navigation once past the hero, but not over the Events Grand Prix HUD.
      const ev = document.getElementById("events")?.getBoundingClientRect();
      const covered = ev ? ev.top < vh * 0.5 && ev.bottom > vh * 0.5 : false;
      const show = sy > vh * 0.5 && !covered && !document.getElementById("tcb-loader");
      if (show !== lastShow) {
        lastShow = show;
        setShowNav(show);
      }
      // In the Events Grand Prix Byte drives the race car, so the starship parks out of sight
      // until the lap is over (one Byte vehicle on screen at a time).
      const racing = ev ? ev.top < vh * 0.35 && ev.bottom > vh * 0.65 : false;
      if (racing !== lastRacing) {
        lastRacing = racing;
        journey.racing = racing;
        const o = racing ? "0" : "1";
        if (ship.current) ship.current.style.opacity = o;
        if (railShip.current) railShip.current.style.opacity = o;
      }

      // The ship on the route.
      const r = routeRef.current;
      const sh = ship.current;
      if (r && sh) {
        const target = lengthAtY(r, reading);
        if (s < 0) s = target;
        const diff = target - s;
        if (Math.abs(diff) > 0.5) dir = diff > 0 ? 1 : -1;
        s += reduce ? diff : diff * (1 - Math.exp(-dt * 5));
        const p = pointAt(r, s);
        const heading = p.angle + (dir < 0 ? Math.PI : 0);
        let da = heading - angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        angle += reduce ? da : da * (1 - Math.exp(-dt * 7));
        const bob = reduce ? 0 : Math.sin(now / 520) * 1.5;
        const roll = reduce ? 0 : Math.sin(now / 760) * 0.035;
        sh.style.transform = `translate3d(${p.x.toFixed(1)}px, ${(p.y + bob).toFixed(1)}px, 0) rotate(${(angle + roll).toFixed(4)}rad)`;

        // Light the route up to the ship (two counter-moving transforms; no repaint of the line).
        if (Math.abs(p.y - lastReveal) > 0.5 && revealOuter.current && revealInner.current) {
          lastReveal = p.y;
          const h = revealOuter.current.offsetHeight;
          revealOuter.current.style.transform = `translate3d(0, ${(p.y - h).toFixed(1)}px, 0)`;
          revealInner.current.style.transform = `translate3d(0, ${(h - p.y).toFixed(1)}px, 0)`;
        }

        // Planet beacons: dim ahead, glowing as the ship approaches, lit once reached.
        for (let i = 0; i < r.islands.length; i++) {
          const el = islandEls.current[i];
          if (!el) continue;
          const dy = r.islands[i].y - p.y;
          const st = dy <= 24 ? "reached" : dy < vh * 0.7 ? "near" : "ahead";
          if (states[i] !== st) {
            states[i] = st;
            el.dataset.state = st;
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const jump = useCallback((i: number) => scrollToId(STOPS[i].id), []);

  return (
    <>
      {route && wide && (
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-[5] w-full overflow-hidden"
          style={{ height: size.h }}
        >
          {/* the whole route, faint and dotted */}
          <svg className="absolute left-0 top-0" width={size.w} height={size.h} aria-hidden>
            <path d={route.d} fill="none" className="stroke-accent/[0.07]" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            <path d={route.d} fill="none" className="stroke-accent/30" strokeWidth={1.6} strokeDasharray="1.5 9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {/* the flown part, solid; revealed up to the ship */}
          <div ref={revealOuter} className="absolute left-0 top-0 w-full overflow-hidden will-change-transform" style={{ height: size.h }}>
            <div ref={revealInner} className="absolute left-0 top-0 w-full will-change-transform" style={{ height: size.h }}>
              <svg className="absolute left-0 top-0" width={size.w} height={size.h} aria-hidden>
                <path d={route.d} fill="none" className="stroke-accent/20" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
                <path d={route.d} fill="none" className="stroke-accent" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {route.islands.map((isl, i) => (
            <div key={STOPS[i].id} className="absolute" style={{ left: isl.x, top: isl.y }}>
              <DigitalIsland
                index={i + 1}
                name={STOPS[i].name}
                side={STOPS[i].lane}
                onClick={() => jump(i)}
                setRef={(el) => {
                  islandEls.current[i] = el;
                }}
              />
            </div>
          ))}

          {/* the ship (its origin is the hull's centre, so rotation follows the route) */}
          <div ref={ship} className="absolute left-0 top-0 transition-opacity duration-500 will-change-transform" style={{ transform: "translate3d(-300px, -300px, 0)" }}>
            <div
              className="absolute drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)]"
              style={{ left: -82 * SHIP_SCALE, top: -30 * SHIP_SCALE, width: 122 * SHIP_SCALE, height: 60 * SHIP_SCALE }}
            >
              <Starship className="h-full w-full" />
            </div>
          </div>
        </div>
      )}

      <IslandNavigation
        active={active}
        show={showNav}
        wide={wide}
        onJump={jump}
        railShip={railShip}
        railFill={railFill}
        pillFill={pillFill}
      />
    </>
  );
}
