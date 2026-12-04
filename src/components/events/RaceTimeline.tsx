"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { site } from "@/data/site";
import { checkpointU, eventColor } from "@/lib/content/derive";
import type { ClubEvent } from "@/lib/content/types";
import type { MinimapData, RaceEvent, RaceState } from "./RaceScene";

const RaceScene = dynamic(() => import("./RaceScene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-canvas font-mono text-xs text-subtle">
      warming up engines…
    </div>
  ),
});

function EventCard({ ev, index }: { ev: RaceEvent; index: number }) {
  return (
    <div className="glass-strong overflow-hidden rounded-3xl">
      {ev.image ? (
        <div className="relative h-20 overflow-hidden sm:h-44">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ev.image} alt={ev.title} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
        </div>
      ) : (
        <div className="relative grid h-16 place-items-center overflow-hidden sm:h-36" style={{ background: `radial-gradient(circle at 50% 120%, ${ev.color}55, transparent 70%)` }}>
          <span className="font-mono text-4xl tracking-widest text-white/80">? ? ?</span>
        </div>
      )}
      <div className="space-y-2 p-4 sm:space-y-3 sm:p-6">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
          <span className="rounded-full px-2 py-0.5 font-semibold text-black" style={{ background: ev.color }}>
            CP {String(index + 1).padStart(2, "0")}
          </span>
          <span className="text-muted">{ev.date}</span>
          {ev.upcoming && <span className="text-accent">· upcoming</span>}
        </div>
        <h3 className="font-display text-xl font-semibold tracking-tight sm:text-3xl">{ev.title}</h3>
        <p className="hidden text-sm leading-relaxed text-muted sm:block">{ev.description}</p>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {ev.stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
              <div className="font-display text-base font-semibold sm:text-lg" style={{ color: ev.color }}>{s.value}</div>
              <div className="text-[10.5px] leading-tight text-subtle">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function RaceTimeline({ events: source }: { events: ClubEvent[] }) {
  const events = useMemo<RaceEvent[]>(() => source.map((e) => ({ ...e, color: eventColor(e.upcoming) })), [source]);
  const n = events.length;
  const gates = useMemo(() => events.map((_, i) => checkpointU(i, n)), [events, n]);
  const section = useRef<HTMLElement>(null);
  const race = useRef<RaceState>({ p: 0, target: 0, u: 0, speed: 0 });
  const bar = useRef<HTMLDivElement>(null);
  const speedEl = useRef<HTMLSpanElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const [cp, setCp] = useState(-1);
  const [lights, setLights] = useState(0);
  const [inView, setInView] = useState(false);
  const [map, setMap] = useState<MinimapData | null>(null);
  const onMinimap = useCallback((m: MinimapData) => setMap(m), []);
  const [preview, setPreview] = useState<number | null>(null);

  // Click a checkpoint: scroll to where the car reaches that gate (inverse of the target mapping below).
  const goTo = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const range = el.offsetHeight - window.innerHeight;
    const p = 0.06 + Math.min(1, gates[i] + 0.01) * 0.9;
    const y = top + p * range;
    if (window.tcbLenis) window.tcbLenis.scrollTo(y);
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);

    let raf = 0;
    let lastCp = -2;
    let lastLights = -1;
    const loop = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(total, 1)));
      const st = race.current;
      st.p = p;
      st.target = Math.min(1, Math.max(0, (p - 0.06) / 0.9));

      if (bar.current) bar.current.style.transform = `scaleX(${st.u})`;
      if (speedEl.current) speedEl.current.textContent = String(Math.min(372, Math.round(st.speed)));

      let idx = -1;
      for (let i = 0; i < n; i++) if (st.u >= gates[i] - 0.025) idx = i;
      if (st.u > 0.975) idx = n;
      if (idx !== lastCp) {
        lastCp = idx;
        setCp(idx);
      }
      const lit = p < 0.055 ? Math.min(5, Math.floor((p / 0.05) * 6)) : 0;
      if (lit !== lastLights) {
        lastLights = lit;
        setLights(lit);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [n, gates]);

  return (
    <section ref={section} id="events" className="relative h-[680vh]">
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        <div className="absolute inset-0">
          <RaceScene race={race} events={events} active={inView} dot={dot} onMinimap={onMinimap} />
        </div>

        {/* readability gradients */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-canvas via-canvas/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-canvas/90 to-transparent" />

        {/* title */}
        <div className="pointer-events-none absolute left-0 top-0 w-full px-5 pt-24 sm:px-8 md:pt-28">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-accent" />
              <span className="eyebrow">Sector 04 · Events Grand Prix</span>
            </div>
            <h2 className="section-title mt-3 text-4xl text-gradient-soft sm:text-5xl md:text-6xl">
              Every event. <span className="text-gradient">One lap.</span>
            </h2>
            <p className="mt-2 hidden max-w-md text-sm text-muted sm:block">
              Byte parks the starship and takes the wheel here. Scroll to drive through every TCB checkpoint since 2024; hover a
              checkpoint below for a preview, click to jump.
            </p>
          </div>
        </div>

        {/* checkpoint card */}
        <div className="absolute bottom-24 left-3 right-8 sm:inset-x-auto sm:right-6 sm:top-1/2 sm:bottom-auto sm:w-[400px] sm:-translate-y-1/2 lg:right-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={cp}
              initial={{ opacity: 0, x: 40, rotateY: -18 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={{ opacity: 0, x: -30, rotateY: 12 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformPerspective: 1000 }}
            >
              {cp === -1 && (
                <div className="glass-strong space-y-4 rounded-3xl p-6">
                  <div className="flex gap-2.5">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className={`h-7 w-7 rounded-full border border-white/10 transition-all duration-200 ${
                          i < lights ? "bg-[#ff2d3d] shadow-[0_0_24px_#ff2d3d]" : "bg-[#2a1215]"
                        }`}
                      />
                    ))}
                  </div>
                  <h3 className="font-display text-2xl font-semibold">
                    {lights === 5 ? "Lights out…" : "On the grid"}
                  </h3>
                  <p className="text-sm text-muted">
                    {n} checkpoints. One lap. Every event since 2024, from FizzBuzz to whatever&apos;s next.
                    <span className="text-ink"> Keep scrolling to drive.</span>
                  </p>
                </div>
              )}
              {cp >= 0 && cp < n && <EventCard ev={events[cp]} index={cp} />}
              {cp === n && (
                <div className="glass-strong space-y-4 rounded-3xl p-6">
                  <div className="text-4xl">🏁</div>
                  <h3 className="font-display text-3xl font-semibold">Lap complete.</h3>
                  <p className="text-sm text-muted">
                    That&apos;s our story so far. The next lap starts with you. Follow us so you&apos;re on the grid when registrations open.
                  </p>
                  <a href={site.socials.instagram.href} target="_blank" rel="noreferrer" className="btn-primary">
                    Get on the grid
                  </a>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* minimap */}
        {map && (
          <div className="glass absolute bottom-24 left-6 hidden w-52 rounded-2xl p-3 lg:block">
            <div className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wider text-subtle">
              <span>Circuit TCB</span>
              <span>Lap 1/1</span>
            </div>
            <svg viewBox={map.viewBox} className="h-36 w-full">
              <path d={map.d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={4.5} strokeLinejoin="round" />
              <path d={map.d} fill="none" stroke="url(#mm)" strokeWidth={1.4} strokeLinejoin="round" />
              <defs>
                <linearGradient id="mm" x1="0" x2="1">
                  <stop offset="0" stopColor="#13cdce" />
                  <stop offset="1" stopColor="#0b5b7e" />
                </linearGradient>
              </defs>
              {map.gates.map((g, i) => (
                <circle key={i} cx={g.x} cy={g.y} r={1.8} fill={g.color} opacity={i <= cp ? 1 : 0.35} />
              ))}
              <circle ref={dot} r={2.6} fill="#fff" stroke="#13cdce" strokeWidth={1.2} />
            </svg>
          </div>
        )}

        {/* HUD bar */}
        <div className="absolute inset-x-3 bottom-4 sm:inset-x-6">
          <div className="glass mx-auto flex max-w-5xl items-center gap-4 rounded-2xl px-4 py-3 sm:px-5">
            <div className="hidden shrink-0 font-mono text-[11px] leading-tight text-subtle sm:block">
              <div className="text-ink">
                <span ref={speedEl} className="inline-block w-[3ch] text-right font-semibold text-accent">0</span> km/h
              </div>
              <div>speed</div>
            </div>
            <div className="relative flex-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div ref={bar} className="h-full origin-left rounded-full bg-gradient-to-r from-azure-2 to-accent" style={{ transform: "scaleX(0)" }} />
              </div>
              {events.map((ev, i) => (
                <div key={ev.id} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${gates[i] * 100}%` }}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    onPointerEnter={() => setPreview(i)}
                    onPointerLeave={() => setPreview(null)}
                    onFocus={() => setPreview(i)}
                    onBlur={() => setPreview(null)}
                    aria-label={`Jump to checkpoint ${i + 1}: ${ev.title}, ${ev.date}`}
                    aria-current={i === cp ? "step" : undefined}
                    className="group grid h-8 w-8 place-items-center rounded-full"
                  >
                    <span
                      className="block rounded-full border-2 border-canvas transition-all duration-300 group-hover:scale-125"
                      style={{
                        width: i === cp ? 15 : 12,
                        height: i === cp ? 15 : 12,
                        background: i <= cp ? ev.color : "#2c3134",
                        boxShadow: i <= cp ? `0 0 10px ${ev.color}99` : "none",
                      }}
                    />
                  </button>
                  <span className="pointer-events-none absolute left-1/2 top-7 hidden -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-subtle md:block">
                    {ev.year}
                  </span>
                  <AnimatePresence>
                    {preview === i && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        className={`glass-strong pointer-events-none absolute bottom-10 z-20 w-56 overflow-hidden rounded-2xl ${
                          i === 0 ? "left-0" : i === n - 1 ? "right-0" : "left-1/2 -translate-x-1/2"
                        }`}
                      >
                        {ev.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ev.image} alt="" className="h-24 w-full object-cover" referrerPolicy="no-referrer" />
                        )}
                        <div className="p-3">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                            CP {String(i + 1).padStart(2, "0")} · {ev.date}
                          </div>
                          <div className="mt-0.5 font-display text-base font-semibold">{ev.title}</div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
            <div className="shrink-0 text-right font-mono text-[11px] leading-tight text-subtle">
              <div className="text-ink">
                CP <span className="text-accent">{Math.max(0, Math.min(cp + 1, n))}</span>/{n}
              </div>
              <div>checkpoint</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
