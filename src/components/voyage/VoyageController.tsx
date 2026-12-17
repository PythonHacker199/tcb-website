"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { dockedRouteT, ROUTE_LENGTH, routeAt, WORLD_SCALE, type RoutePoint } from "@/lib/route";
import { scrollToId } from "@/lib/scroll";
import { READING_LINE, STOPS, activeStop, journey } from "@/lib/voyage";
import InteractiveNavigation, { announceStop, chartLive } from "./InteractiveNavigation";
import MobileExperience from "./MobileExperience";

gsap.registerPlugin(ScrollTrigger);

/**
 * VoyageController: the one scroll and scene state controller of the Digital Odyssey.
 *
 * One tick on the GSAP ticker (the same clock that drives Lenis and ScrollTrigger) reads the
 * scroll position and writes the shared journey state: where the reader is among the
 * destinations, where the ship is on the route (sprung, so it accelerates, decelerates and moors
 * at each destination), which side of the screen it sails on, how fast it goes, and whether the
 * Events Grand Prix has the screen. The 3D world, the voyage charts, the rail and the pill all
 * read that state; nothing else measures the scroll.
 *
 * It also owns the scene timelines: one ScrollTrigger per scene (eight in all) that plays that
 * section's editorial entrance once, and the Awakening intro once the loader is gone.
 */
export default function VoyageController() {
  const [active, setActive] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const tops = useRef<number[]>([]);
  const pillFill = useRef<HTMLSpanElement>(null);
  const railFill = useRef<HTMLDivElement>(null);
  const railMarker = useRef<HTMLDivElement>(null);

  // Measure where each destination's section starts, whenever the layout changes.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const sy = window.scrollY;
        let prev = 0;
        tops.current = STOPS.map((s) => {
          const el = document.getElementById(s.id);
          if (el) prev = el.getBoundingClientRect().top + sy;
          return prev;
        });
        ScrollTrigger.refresh();
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // The tick.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = STOPS.length;
    let v = 0;
    let first = true;
    let lastActive = -1;
    let lastShow = false;
    let introStarted = false;
    const pt: RoutePoint = { x: 0, y: 0, angle: 0 };
    if (reduce) journey.intro = 1;

    const tick = (_time: number, deltaMs: number) => {
      const dt = Math.min(deltaMs / 1000, 0.05) || 1 / 60;
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const reading = sy + vh * READING_LINE;
      const ys = tops.current;
      if (!ys.length) return;

      // Where the reader is among the destinations.
      const idx = activeStop(ys, reading);
      let f = idx;
      const atBottom = sy >= document.documentElement.scrollHeight - vh - 2;
      if (atBottom) f = n - 1;
      else if (idx < n - 1) f = idx + Math.min(1, Math.max(0, (reading - ys[idx]) / Math.max(ys[idx + 1] - ys[idx], 1)));
      journey.f = f;
      const shown = atBottom ? n - 1 : idx;
      if (shown !== lastActive) {
        lastActive = shown;
        setActive(shown);
        announceStop(shown);
      }

      // The ship: a critically damped spring towards the docked target.
      const target = dockedRouteT(f);
      if (first || reduce) {
        journey.t = target;
        v = 0;
        first = false;
      } else {
        const k = 16;
        v += ((target - journey.t) * k - v * 2 * Math.sqrt(k)) * dt;
        journey.t += v * dt;
      }
      journey.speed = Math.min((Math.abs(v) * ROUTE_LENGTH * WORLD_SCALE) / 16, 1);

      // Which side of the screen the ship sails on: the current section's, switching to the next
      // section's lane as the ship sets off towards it.
      const u = f - Math.floor(f);
      const laneStop = STOPS[Math.min(u > 0.62 ? idx + 1 : idx, n - 1)];
      const lane = laneStop.lane === "left" ? -1 : laneStop.lane === "center" ? 0 : 1;
      journey.lane += reduce ? lane - journey.lane : (lane - journey.lane) * (1 - Math.exp(-dt * 2.2));

      // The Events Grand Prix covers the screen: the world pauses and the ship moors.
      const ev = document.getElementById("events")?.getBoundingClientRect();
      journey.racing = ev ? ev.top < vh * 0.35 && ev.bottom > vh * 0.65 : false;
      const covered = ev ? ev.top < vh * 0.5 && ev.bottom > vh * 0.5 : false;
      const loader = !!document.getElementById("tcb-loader");
      const show = sy > vh * 0.5 && !covered && !loader;
      if (show !== lastShow) {
        lastShow = show;
        setShowNav(show);
      }

      // The Awakening: once the loader has gone, the signal, the ocean reveal and the ship's entrance.
      if (!introStarted && !loader) {
        introStarted = true;
        if (!reduce) gsap.to(journey, { intro: 1, duration: 3.6, ease: "power2.inOut", delay: 0.15 });
      }

      // Progress readouts and every voyage chart's ship marker.
      const prog = f / (n - 1);
      if (pillFill.current) pillFill.current.style.transform = `scaleX(${prog.toFixed(4)})`;
      if (railFill.current) railFill.current.style.transform = `scaleY(${prog.toFixed(4)})`;
      if (railMarker.current) railMarker.current.style.top = `${(prog * 100).toFixed(2)}%`;
      if (chartLive.size) {
        routeAt(journey.t, pt);
        const deg = (pt.angle * 180) / Math.PI;
        for (const c of chartLive) {
          c.marker?.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${deg.toFixed(1)})`);
          c.sailed?.setAttribute("stroke-dasharray", `${journey.t.toFixed(4)} 1`);
        }
      }
    };

    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  // Scene timelines: one ScrollTrigger per scene, each plays its editorial entrance once.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      for (const s of STOPS) {
        const section = document.getElementById(s.id);
        if (!section) continue;
        const q = gsap.utils.selector(section);
        const parts = { rule: q(".ed-rule"), scene: q(".ed-scene"), eyebrow: q(".ed-eyebrow"), line: q(".ed-line"), sub: q(".ed-sub") };
        if (!parts.line.length && !parts.eyebrow.length) continue;
        const tl = gsap.timeline({ scrollTrigger: { trigger: section, start: "top 80%", once: true } });
        if (parts.rule.length) tl.from(parts.rule, { scaleX: 0, transformOrigin: "0% 50%", duration: 0.7, ease: "power3.out" });
        if (parts.scene.length) tl.from(parts.scene, { autoAlpha: 0, y: 10, duration: 0.5, ease: "power2.out" }, "<0.1");
        if (parts.eyebrow.length) tl.from(parts.eyebrow, { autoAlpha: 0, letterSpacing: "0.42em", duration: 0.9, ease: "power3.out" }, "<");
        if (parts.line.length) tl.from(parts.line, { yPercent: 105, duration: 1, ease: "power4.out", stagger: 0.09 }, "<0.05");
        if (parts.sub.length) tl.from(parts.sub, { autoAlpha: 0, y: 18, duration: 0.8, ease: "power2.out" }, "<0.35");
      }
    });
    return () => ctx.revert();
  }, []);

  const jump = useCallback((i: number) => scrollToId(STOPS[Math.min(Math.max(i, 0), STOPS.length - 1)].id), []);

  return (
    <>
      <InteractiveNavigation active={active} show={showNav} onJump={jump} pillFill={pillFill} />
      <MobileExperience active={active} onJump={jump} railFill={railFill} railMarker={railMarker} />
    </>
  );
}
