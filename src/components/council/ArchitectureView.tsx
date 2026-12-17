"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CROWN, DEPARTMENTS, FOUNDATION, KEEP, departmentOf, rankInDepartment, type Department } from "@/lib/council";
import { journey } from "@/lib/voyage";
import type { Member } from "@/lib/content/types";
import Avatar from "../ui/Avatar";

/**
 * Architecture View of the Council: the team as the cobalt citadel. There is no second 3D scene:
 * while this view is on screen it hands the persistent world's camera a tour of the citadel the
 * ship has been sailing past (journey.council), and picking a department glides the camera to
 * its part of the building and lights it (journey.lights): the spire for the leadership, the
 * domain towers for each department, the hall of the keep for the executives and the harbour
 * ring for the members. The SVG elevation beside the panel is the floor map, and on its own it
 * is the whole view where there is no WebGL.
 */

const FLOORS: { floor: Department["floor"]; label: string }[] = [
  { floor: "The Spire", label: "Spire" },
  { floor: "The Towers", label: "Towers" },
  { floor: "The Hall", label: "Hall" },
  { floor: "The Harbour", label: "Harbour" },
];

export default function ArchitectureView({ members, onProfile }: { members: Member[]; onProfile: (m: Member) => void }) {
  const reduce = useReducedMotion();
  const depts = useMemo(() => {
    const by = new Map<string, Member[]>();
    for (const m of members) {
      const d = departmentOf(m).id;
      by.set(d, [...(by.get(d) ?? []), m]);
    }
    return DEPARTMENTS.filter((d) => by.has(d.id)).map((d) => ({
      d,
      people: (by.get(d.id) ?? []).slice().sort((a, b) => rankInDepartment(a.role) - rankInDepartment(b.role)),
    }));
  }, [members]);
  const [pick, setPick] = useState<string>("leadership");
  const cur = depts.find((x) => x.d.id === pick) ?? depts[0];
  const root = useRef<HTMLDivElement>(null);

  // Hand the world's camera to the citadel only while this view fills the screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        journey.council = e.isIntersecting;
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      journey.council = false;
    };
  }, []);
  useEffect(() => {
    journey.lights = cur ? cur.d.lights : 0;
  }, [cur]);

  if (!cur) return null;
  const idx = depts.indexOf(cur);
  const step = (d: number) => setPick(depts[(idx + d + depts.length) % depts.length].d.id);

  return (
    <div ref={root} className="council-arch relative grid gap-6 lg:min-h-[88vh] lg:grid-cols-[minmax(0,30rem)_1fr] lg:items-center">
      <div className="council-panel relative z-10 rounded-[28px] p-5 sm:p-7">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">Floor map · pick a department</p>

        <div className="mt-4 grid grid-cols-[7.5rem_1fr] gap-5 sm:grid-cols-[9rem_1fr]">
          <CitadelMap lights={cur.d.lights} onPick={(id) => setPick(id)} available={depts.map((x) => x.d.id)} />
          <nav aria-label="Departments of the Council" className="flex flex-col gap-3">
            {FLOORS.map(({ floor, label }) => {
              const here = depts.filter((x) => x.d.floor === floor);
              if (!here.length) return null;
              return (
                <div key={floor}>
                  <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-subtle">{label}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {here.map(({ d, people }) => (
                      <button
                        key={d.id}
                        type="button"
                        aria-pressed={cur.d.id === d.id}
                        onClick={() => setPick(d.id)}
                        className="council-dept"
                      >
                        {d.name}
                        <span>{people.length}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={cur.d.id}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 border-t border-white/10 pt-5"
            aria-live="polite"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-ink">{cur.d.name}</h3>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">{cur.d.floor}</span>
            </div>
            <p className="mt-1.5 text-sm text-muted">{cur.d.blurb}</p>
            <ul className="mt-4 grid max-h-[22rem] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {cur.people.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onProfile(m)} className="council-person group">
                    <Avatar name={m.name} src={m.photo} className="h-10 w-10 shrink-0 text-xs" rounded="rounded-xl" />
                    <span className="min-w-0 text-left">
                      <span className="block truncate font-display text-sm font-bold text-ink group-hover:text-highlight">{m.name}</span>
                      <span className="block truncate text-xs text-muted">{m.role}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>

        <div className="mt-5 flex items-center justify-between">
          <button type="button" onClick={() => step(-1)} className="council-step" aria-label="Previous department">
            ←
          </button>
          <span className="font-mono text-[11px] tracking-[0.2em] text-muted">
            {String(idx + 1).padStart(2, "0")} / {String(depts.length).padStart(2, "0")}
          </span>
          <button type="button" onClick={() => step(1)} className="council-step" aria-label="Next department">
            →
          </button>
        </div>
      </div>
      {/* the right half stays clear: the citadel of the world behind shows through */}
      <div aria-hidden className="hidden lg:block" />
    </div>
  );
}

/** A front elevation of the citadel: spire, crown, the ring of towers, the keep and the harbour. */
function CitadelMap({ lights, onPick, available }: { lights: number; onPick: (id: string) => void; available: string[] }) {
  const on = (mask: number) => (lights & mask ? "is-lit" : "");
  const has = (id: string) => available.includes(id);
  // towers drawn left to right with the department that lives in each (see lib/council.ts)
  const towers: { x: number; h: number; bit: number; dept: string }[] = [
    { x: 14, h: 70, bit: 1 << 4, dept: "graphics" },
    { x: 34, h: 92, bit: 1 << 0, dept: "tech" },
    { x: 54, h: 80, bit: 1 << 5, dept: "content" },
    { x: 106, h: 80, bit: 1 << 6, dept: "events" },
    { x: 126, h: 92, bit: 1 << 1, dept: "tech" },
    { x: 146, h: 70, bit: 1 << 7, dept: "socials" },
  ];
  return (
    <svg viewBox="0 0 172 230" className="council-map w-full" role="img" aria-label="Elevation of the citadel. Lit parts show where the chosen department works.">
      {/* harbour */}
      <g className={`cm-part ${on(FOUNDATION)} ${has("member") ? "cm-hit" : ""}`} onClick={() => has("member") && onPick("member")}>
        <path d="M4 214 H168 L156 226 H16 Z" />
        <path d="M0 208 H172" className="cm-line" />
      </g>
      {/* keep / hall */}
      <g className={`cm-part ${on(KEEP)} ${has("exec") ? "cm-hit" : ""}`} onClick={() => has("exec") && onPick("exec")}>
        <path d="M44 208 V150 L56 138 H116 L128 150 V208 Z" />
        <path d="M58 208 V170 H114 V208" className="cm-line" />
        <path d="M86 170 V208" className="cm-line" />
      </g>
      {/* towers */}
      {towers.map((t, i) => (
        <g key={i} className={`cm-part ${on(t.bit)} ${has(t.dept) ? "cm-hit" : ""}`} onClick={() => has(t.dept) && onPick(t.dept)}>
          <path d={`M${t.x - 7} 208 V${208 - t.h} L${t.x} ${208 - t.h - 12} L${t.x + 7} ${208 - t.h} V208 Z`} />
          <circle cx={t.x} cy={208 - t.h - 16} r="2.4" className="cm-gem" />
        </g>
      ))}
      {/* spire and crown */}
      <g className={`cm-part ${on(CROWN)} ${has("leadership") ? "cm-hit" : ""}`} onClick={() => has("leadership") && onPick("leadership")}>
        <path d="M78 138 L86 34 L94 138 Z" />
        <path d="M86 6 L95 20 L86 30 L77 20 Z" className="cm-crown" />
      </g>
    </svg>
  );
}
