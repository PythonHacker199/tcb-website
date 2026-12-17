"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { DEPARTMENTS, departmentOf, rankInDepartment } from "@/lib/council";
import type { Member, MemberGroup } from "@/lib/content/types";
import { groupLabels } from "@/lib/content/derive";

/**
 * Gallery View of the Council: the floating 3D card gallery (ported from the Guild Roster
 * draft). Cards float in a CSS 3D space (no WebGL, so it never competes with the world's
 * renderer), tilt toward the cursor, flip to a profile, and the whole formation can be dragged
 * to orbit and springs back. Leadership hierarchy for the core team (president in front, the
 * vice president below, each department's lead with their co-leads underneath), with the
 * other groups drifting in the distance. Phones get a swipeable stack, reduced motion a
 * static grid. Its own tiny animation loop only runs while something moves.
 */

const W = 260;
const H = 364;
const PERS = 1600;
const POLY = "0.5,0.5 231.5,0.5 259.5,28.5 259.5,363.5 28.5,363.5 0.5,335.5";
const SETS: MemberGroup[] = ["core", "exec", "member"];
const pad = (n: number) => String(n).padStart(2, "0");
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Pose = { x: number; y: number; z: number; s: number; ry?: number };
type Card = { m: Member; set: MemberGroup; i: number; n: number; tier: number; dept: string; deptName: string };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tierOf(m: Member) {
  if (m.group !== "core") return 5;
  if (/vice/i.test(m.role)) return 2;
  if (/president/i.test(m.role)) return 1;
  return rankInDepartment(m.role) === 2 ? 4 : 3;
}

/** Core formation: president front and centre, VP below, leads in a row with co-leads under them. */
function corePoses(cards: Card[]): Pose[] {
  const PITCH = 166;
  const CW = 150;
  const depts = DEPARTMENTS.filter((d) => cards.some((c) => c.tier >= 3 && c.dept === d.id));
  const cols = depts.map((d) => Math.max(1, cards.filter((c) => c.tier === 4 && c.dept === d.id).length));
  const half = Math.ceil(depts.length / 2);
  const slots: Record<string, number[]> = {};
  let k = 0;
  for (let j = half - 1; j >= 0; j--) slots[depts[j].id] = Array.from({ length: cols[j] }, () => -(CW + PITCH * k++ + PITCH / 2)).reverse();
  k = 0;
  for (let j = half; j < depts.length; j++) slots[depts[j].id] = Array.from({ length: cols[j] }, () => CW + PITCH * k++ + PITCH / 2);
  const used: Record<string, number> = {};
  const leadSeen: Record<string, number> = {};
  const q = cards.map((c): Pose => {
    if (c.tier === 1) return { x: 0, y: -176, z: 170, s: 0.92 };
    if (c.tier === 2) return { x: 0, y: 200, z: 60, s: 0.76 };
    const xs = slots[c.dept] ?? [0];
    if (c.tier === 3) {
      const extra = leadSeen[c.dept] ?? 0;
      leadSeen[c.dept] = extra + 1;
      return { x: xs.reduce((a, b) => a + b, 0) / xs.length + extra * 40, y: -140 - extra * 30, z: -60 - extra * 40, s: 0.6 };
    }
    const j = used[c.dept] ?? 0;
    used[c.dept] = j + 1;
    return { x: xs[Math.min(j, xs.length - 1)], y: 202, z: -170, s: 0.54 };
  });
  let mn = 1e9;
  let mx = -1e9;
  q.forEach((o) => {
    mn = Math.min(mn, o.x - (W * o.s) / 2);
    mx = Math.max(mx, o.x + (W * o.s) / 2);
  });
  const cx = (mn + mx) / 2;
  q.forEach((o) => {
    o.x -= cx;
    const t = o.x / 900;
    o.z += 110 * t * t; // concave arc: the ends swing forward and turn inward
    o.ry = -t * 16;
  });
  return q;
}

/** Executives and members: rows of up to seven, gently curved. */
function formPoses(n: number, seed: number): Pose[] {
  const r = rng(seed);
  const per = 7;
  const rows = Math.ceil(n / per) || 1;
  const PITCH = 178;
  const q: Pose[] = [];
  for (let i = 0; i < n; i++) {
    const ri = Math.floor(i / per);
    const inRow = Math.min(per, n - ri * per);
    const j = i - ri * per;
    const x = (j - (inRow - 1) / 2) * PITCH + (r() - 0.5) * 18;
    const t = x / 800;
    q.push({ x, y: (ri - (rows - 1) / 2) * 236 + (r() - 0.5) * 26, z: -30 + (r() - 0.5) * 90 + 90 * t * t, s: 0.58, ry: -t * 14 });
  }
  return q;
}

function extents(poses: Pose[]) {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  poses.forEach((q) => {
    const m = PERS / (PERS - q.z);
    const hw = ((W * q.s) / 2) * m;
    const hh = ((H * q.s) / 2) * m;
    x0 = Math.min(x0, q.x * m - hw);
    x1 = Math.max(x1, q.x * m + hw);
    y0 = Math.min(y0, q.y * m - hh - 30 * q.s * m);
    y1 = Math.max(y1, q.y * m + hh);
  });
  return { x0, x1, y0, y1 };
}

const poseCss = (q: Pose) => `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,${q.z.toFixed(1)}px) rotateY(${(q.ry ?? 0).toFixed(2)}deg) scale(${q.s})`;
const initials = (n: string) => {
  const w = n.trim().split(/\s+/);
  return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
};

function useMedia(query: string, ssr = false) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => ssr,
  );
}

const Icon = {
  linkedin: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 10.5V17M8 7.4v.1M12 17v-6.5M12 13.6c0-1.9 1-3.1 2.4-3.1s2.1 1 2.1 2.9V17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

export default function GalleryView({ members, onProfile }: { members: Member[]; onProfile: (m: Member) => void }) {
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 899px)"); // phones and portrait tablets: the swipe stack
  const mode: "d3" | "m" | "rm" = reduce ? "rm" : phone ? "m" : "d3";

  const cards = useMemo(() => {
    const out: Card[] = [];
    for (const set of SETS) {
      const L = members
        .filter((m) => m.group === set)
        .map((m) => ({ m, tier: tierOf(m), d: departmentOf(m) }))
        .sort((a, b) => a.tier - b.tier || DEPARTMENTS.indexOf(a.d) - DEPARTMENTS.indexOf(b.d));
      L.forEach(({ m, tier, d }, i) => out.push({ m, set, i, n: L.length, tier, dept: d.id, deptName: d.name }));
    }
    return out;
  }, [members]);
  const sets = SETS.filter((s) => cards.some((c) => c.set === s));
  const poses = useMemo(() => {
    const p = {} as Record<MemberGroup, Pose[]>;
    for (const s of SETS) {
      const L = cards.filter((c) => c.set === s);
      p[s] = s === "core" ? corePoses(L) : formPoses(L.length, s === "exec" ? 11 : 23);
    }
    return p;
  }, [cards]);
  const cloud = useMemo(() => {
    const r = rng(99);
    return cards.map(() => ({ x: (r() * 2 - 1) * 1500, y: (r() * 2 - 1) * 520 - 40, z: -1900 - r() * 900, s: 0.5, ry: (r() - 0.5) * 30 }));
  }, [cards]);
  const bob = useMemo(() => {
    const r = rng(2026);
    return cards.map(() => ({
      "--bp": `${(1 + r()).toFixed(2)}s`,
      "--bd": `${(-r() * 4).toFixed(2)}s`,
      "--dp": `${(12 + r() * 10).toFixed(1)}s`,
      "--dx": `${((r() - 0.5) * 80).toFixed(0)}px`,
      "--dy": `${((r() - 0.5) * 50).toFixed(0)}px`,
    }));
  }, [cards]);

  const [tabPick, setTab] = useState<MemberGroup>("core");
  const tab = sets.includes(tabPick) ? tabPick : sets[0] ?? "core";
  const [filter, setFilter] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [cur, setCur] = useState(0);
  const [rov, setRov] = useState<string | null>(null);
  const [fit, setFit] = useState({ x: 0, y: 0, f: 1 });
  const [msg, setMsg] = useState("");

  const coreDepts = DEPARTMENTS.filter((d) => cards.some((c) => c.set === "core" && c.tier >= 3 && c.dept === d.id));
  const active = cards.filter((c) => c.set === tab && (mode === "m" && filter ? c.dept === filter : true));

  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLDivElement>());
  const cam = useRef({ yaw: 0, pitch: 0, vy: 0, vp: 0, ty: 0, tp: 0, dolly: 0, td: 0 });
  const drag = useRef({ down: false, on: false, moved: false, id: 0, sx: 0, sy: 0, y0: 0, p0: 0 });
  const sw = useRef({ down: false, moved: false, id: 0, sx: 0, sy: 0, dx: 0, key: "" });
  const raf = useRef(0);
  const last = useRef(0);
  const hot = useRef<string | null>(null);

  // ---- the gallery's own camera: parallax, drag-orbit with a spring back, dolly
  const kickRef = useRef<() => void>(() => {});
  useEffect(() => {
    const tick = (t: number) => {
      raf.current = 0;
      const c = cam.current;
      const dt = last.current ? Math.min(0.05, (t - last.current) / 1000) : 0.016;
      last.current = t;
      if (!drag.current.on) {
        c.vy += (70 * (c.ty - c.yaw) - 10 * c.vy) * dt;
        c.yaw += c.vy * dt;
        c.vp += (70 * (c.tp - c.pitch) - 10 * c.vp) * dt;
        c.pitch += c.vp * dt;
      }
      c.dolly += (c.td - c.dolly) * Math.min(1, dt * 4);
      if (scene.current) scene.current.style.transform = `translateZ(${c.dolly.toFixed(1)}px) rotateX(${c.pitch.toFixed(3)}deg) rotateY(${c.yaw.toFixed(3)}deg)`;
      const moving = drag.current.on || Math.abs(c.vy) + Math.abs(c.vp) > 0.02 || Math.abs(c.ty - c.yaw) + Math.abs(c.tp - c.pitch) > 0.02 || Math.abs(c.td - c.dolly) > 0.2;
      if (moving) raf.current = requestAnimationFrame(tick);
      else last.current = 0;
    };
    kickRef.current = () => {
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    };
    return () => cancelAnimationFrame(raf.current);
  }, []);
  const kick = useCallback(() => {
    if (mode === "d3") kickRef.current();
  }, [mode]);

  // ---- names: shrink each to fit the card in at most two lines, never breaking a word
  useEffect(() => {
    let dead = false;
    document.fonts.ready.then(() => {
      if (dead) return;
      scene.current?.querySelectorAll<HTMLElement>(".gx-nm, .gx-bk-nm").forEach((el) => {
        let fs = el.classList.contains("gx-nm") ? 22 : 21;
        el.style.fontSize = "";
        while (fs > 12 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > fs * 1.04 * 2 + 2)) {
          fs -= 1;
          el.style.fontSize = `${fs}px`;
        }
      });
    });
    return () => {
      dead = true;
    };
  }, [cards, mode]);

  // ---- fit the formation to the stage
  useEffect(() => {
    if (mode !== "d3" || !stage.current) return;
    const el = stage.current;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const e = extents(poses[tab]);
      const f = Math.min((r.width - 40) / (e.x1 - e.x0), (r.height - 24) / (e.y1 - e.y0), 1.15);
      setFit({ x: (-(e.x0 + e.x1) / 2) * f, y: (-(e.y0 + e.y1) / 2) * f, f });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, poses, tab]);

  useEffect(() => {
    cam.current.td = mode === "d3" && filter && tab === "core" ? 90 : 0;
    kick();
  }, [filter, tab, mode, kick]);

  const keyOf = (c: Card) => c.m.id;
  const open = (c: Card) => {
    setFocused(keyOf(c));
    cam.current.ty = cam.current.tp = 0;
    kick();
    setMsg(`${c.m.name}, ${c.m.role}. Profile open. Press Escape to flip back.`);
    setTimeout(() => els.current.get(keyOf(c))?.querySelector<HTMLButtonElement>(".gx-close")?.focus({ preventScroll: true }), mode === "rm" ? 0 : 350);
  };
  const shut = (refocus = true) => {
    const k = focused;
    if (!k) return;
    setFocused(null);
    kick();
    if (refocus) {
      setRov(k);
      requestAnimationFrame(() => els.current.get(k)?.querySelector<HTMLButtonElement>(".gx-front")?.focus({ preventScroll: true }));
    }
  };
  const go = (nextTab: MemberGroup, nextFilter: string | null) => {
    setFocused(null);
    const changed = nextTab !== tab;
    setTab(nextTab);
    setFilter(nextTab === "core" ? nextFilter : null);
    if (changed || mode === "m") setCur(0);
    const n = cards.filter((c) => c.set === nextTab).length;
    setMsg(changed ? `${groupLabels[nextTab]}: ${n} people.` : nextFilter ? `${nextFilter} brought forward.` : "Showing the whole team.");
  };
  const step = (d: number) => {
    if (!active.length) return;
    setFocused(null);
    const i = clamp(cur + d, 0, active.length - 1);
    setCur(i);
    setRov(keyOf(active[i]));
  };

  useEffect(() => {
    if (!focused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFocused(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused]);

  const setHot = (k: string | null) => {
    if (hot.current === k) return;
    if (hot.current) {
      const el = els.current.get(hot.current);
      el?.classList.remove("gx-hot");
      const t = el?.querySelector<HTMLElement>(".gx-tilt");
      if (t) t.style.transform = "";
    }
    hot.current = k;
    if (k) els.current.get(k)?.classList.add("gx-hot");
  };

  // ---- pointer: parallax + drag-orbit (desktop), swipe (phone)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (mode === "m") {
        const s = sw.current;
        if (!s.down || e.pointerId !== s.id) return;
        const dx = e.clientX - s.sx;
        const dy = e.clientY - s.sy;
        const el = els.current.get(s.key);
        if (!s.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          s.moved = true;
          if (el) el.style.transition = "none";
        }
        if (s.moved && el) {
          s.dx = dx;
          el.style.transform = `translate3d(${dx}px,0,0) rotate(${(dx * 0.05).toFixed(2)}deg)`;
        }
        return;
      }
      if (mode !== "d3") return;
      const c = cam.current;
      const r = stage.current?.getBoundingClientRect();
      const inside = r && e.clientY > r.top - 100 && e.clientY < r.bottom + 100;
      if (e.pointerType !== "touch" && inside) {
        c.ty = focused ? 0 : (e.clientX / innerWidth - 0.5) * 7;
        c.tp = focused ? 0 : -(e.clientY / innerHeight - 0.5) * 5;
      }
      const d = drag.current;
      if (d.down && e.pointerId === d.id) {
        const dx = e.clientX - d.sx;
        const dy = e.clientY - d.sy;
        if (!d.on && Math.hypot(dx, dy) > 6) {
          d.on = d.moved = true;
          stage.current?.classList.add("gx-grabbing");
          setHot(null);
        }
        if (d.on) {
          c.yaw = clamp(d.y0 + dx * 0.12, -25, 25);
          c.pitch = clamp(d.p0 - dy * 0.05, -10, 10);
          c.vy = c.vp = 0;
        }
      }
      if (inside || d.on) kick();
    };
    const up = (e: PointerEvent) => {
      if (mode === "m") {
        const s = sw.current;
        if (!s.down || e.pointerId !== s.id) return;
        s.down = false;
        const el = els.current.get(s.key);
        if (el) el.style.transition = "";
        if (!s.moved) return;
        if (s.dx < -70) step(1);
        else if (s.dx > 70) step(-1);
        else if (el) el.style.transform = "translate3d(0,0,0)";
        return;
      }
      const d = drag.current;
      if (d.down && e.pointerId === d.id) {
        d.down = false;
        if (d.on) {
          d.on = false;
          stage.current?.classList.remove("gx-grabbing");
          kick();
        }
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  });


  const onStageDown = (e: React.PointerEvent) => {
    drag.current.moved = false;
    sw.current.moved = false;
    if (mode === "m") {
      const el = (e.target as HTMLElement).closest<HTMLElement>(".gx-card");
      if (!el || el.dataset.key !== (active[cur] && keyOf(active[cur]))) return;
      Object.assign(sw.current, { down: true, moved: false, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 0, key: el.dataset.key });
      return;
    }
    if (mode !== "d3" || e.button !== 0 || focused) return;
    Object.assign(drag.current, { down: true, on: false, id: e.pointerId, sx: e.clientX, sy: e.clientY, y0: cam.current.yaw, p0: cam.current.pitch });
  };
  const onSceneMove = (e: React.PointerEvent) => {
    if (mode !== "d3" || drag.current.on || e.pointerType === "touch") return;
    const el = (e.target as HTMLElement).closest<HTMLElement>(".gx-card");
    const k = el?.dataset.key ?? null;
    if (!el || !k || k === focused || el.dataset.state !== "active" || el.classList.contains("gx-dim")) {
      setHot(null);
      return;
    }
    setHot(k);
    const r = el.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    const t = el.querySelector<HTMLElement>(".gx-tilt");
    if (t) t.style.transform = `translateZ(44px) rotateX(${((0.5 - py) * 24).toFixed(2)}deg) rotateY(${((px - 0.5) * 24).toFixed(2)}deg)`;
    el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current.moved || sw.current.moved) {
      drag.current.moved = sw.current.moved = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };
  const onKeyNav = (e: React.KeyboardEvent, c: Card) => {
    const k = e.key;
    let d = 0;
    if (k === "ArrowRight" || k === "ArrowDown") d = 1;
    else if (k === "ArrowLeft" || k === "ArrowUp") d = -1;
    else if (k === "Home") d = -1e3;
    else if (k === "End") d = 1e3;
    else return;
    e.preventDefault();
    const i = clamp(active.indexOf(c) + d, 0, active.length - 1);
    const n = active[i];
    if (mode === "m") setCur(i);
    setRov(keyOf(n));
    els.current.get(keyOf(n))?.querySelector<HTMLButtonElement>(".gx-front")?.focus({ preventScroll: true });
  };

  const roving = rov && active.some((c) => keyOf(c) === rov) ? rov : active[0] && keyOf(active[0]);

  return (
    <div className={`gx gx-${mode}`}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="gx-tabs" role="tablist" aria-label="Team groups">
          {sets.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={tab === s}
              tabIndex={tab === s ? 0 : -1}
              onClick={() => go(s, null)}
              onKeyDown={(e) => {
                const i = sets.indexOf(s);
                const j = e.key === "ArrowRight" ? (i + 1) % sets.length : e.key === "ArrowLeft" ? (i + sets.length - 1) % sets.length : -1;
                if (j < 0) return;
                e.preventDefault();
                go(sets[j], null);
                (e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus();
              }}
              className="gx-tab"
            >
              {groupLabels[s]} <span>({cards.filter((c) => c.set === s).length})</span>
            </button>
          ))}
        </div>
        {tab === "core" && coreDepts.length > 1 && (
          <div className="gx-chips hide-scrollbar" role="group" aria-label="Filter by department">
            <button type="button" className="chip" aria-pressed={!filter} onClick={() => go("core", null)}>
              All
            </button>
            {coreDepts.map((d) => (
              <button key={d.id} type="button" className="chip" aria-pressed={filter === d.id} onClick={() => go("core", filter === d.id ? null : d.id)}>
                {d.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        ref={stage}
        className="gx-stage"
        onPointerDown={onStageDown}
        onClickCapture={onClickCapture}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest(".gx-card")) shut(false);
        }}
        aria-label={`${groupLabels[tab]}: drag to look around, arrow keys to move between cards`}
        role="region"
      >
        <div className="gx-fit" style={mode === "d3" ? { transform: `translate(${fit.x.toFixed(1)}px,${fit.y.toFixed(1)}px) scale(${fit.f.toFixed(4)})` } : undefined}>
          <div ref={scene} className="gx-scene" onPointerMove={onSceneMove} onPointerLeave={() => setHot(null)}>
            {mode === "rm" && <h3 className="gx-th">{groupLabels[tab]}</h3>}
            {cards.map((c, ci) => {
              const k = keyOf(c);
              const isFocused = focused === k;
              let state: "active" | "cloud" | "out" | "hidden" = c.set === tab ? "active" : c.set === "core" ? "out" : "cloud";
              let o = 1;
              let q: Pose | null = null;
              let style: CSSProperties = { ...(bob[ci] as CSSProperties) };
              if (mode === "m") {
                const i = active.indexOf(c);
                if (i < 0) state = "hidden";
                else {
                  const d = i - cur;
                  let t = "translate3d(0,0,0)";
                  if (d < 0) {
                    t = "translate3d(-125%,0,0) rotate(-9deg)";
                    o = 0;
                  } else if (d > 0 && d <= 2) t = `translate3d(0,${d * 16}px,0) scale(${1 - d * 0.06})`;
                  else if (d > 2) {
                    t = "translate3d(0,32px,0) scale(.88)";
                    o = 0;
                  }
                  style = { ...style, transform: t, zIndex: 100 - Math.abs(d) };
                }
              } else if (mode === "d3") {
                if (state === "active") {
                  q = poses[tab][c.i];
                  if (filter && tab === "core") {
                    if (c.dept === filter && c.tier >= 3) {
                      const group = active.filter((x) => x.dept === filter && x.tier >= 3);
                      const j = group.indexOf(c);
                      q = { x: (j - (group.length - 1) / 2) * 220, y: -10, z: 340, s: j === 0 ? 0.78 : 0.66, ry: 0 };
                    } else o = 0.25;
                  }
                  if (focused) {
                    if (isFocused) q = { x: 0, y: -10, z: 520, s: 1, ry: 0 };
                    else o = 0.25;
                  }
                } else if (state === "out") {
                  const b = poses.core[c.i];
                  q = { x: b.x * 1.4, y: b.y * 1.2, z: -2600, s: 0.5, ry: b.ry };
                  o = 0;
                } else {
                  q = cloud[ci];
                  o = 0.2;
                }
                style = { ...style, transform: poseCss(q) };
              } else if (state !== "active") state = "hidden";
              const live = state === "active" && (mode !== "m" || active.indexOf(c) === cur);
              const idx = `${pad(c.i + 1)}/${pad(c.n)}`;
              return (
                <div
                  key={k}
                  ref={(el) => {
                    if (el) els.current.set(k, el);
                    else els.current.delete(k);
                  }}
                  data-key={k}
                  data-state={state}
                  data-tier={c.tier}
                  className={`gx-card ${state === "active" && o < 1 ? "gx-dim" : ""} ${isFocused ? "gx-flipped gx-focused" : ""}`}
                  style={{ ...style, ["--o" as string]: o }}
                  inert={!live}
                  aria-hidden={state !== "active" ? true : undefined}
                >
                  <div className="gx-bob">
                    <div className="gx-tilt">
                      <div className="gx-flip">
                        <button
                          type="button"
                          className="gx-face gx-front"
                          tabIndex={roving === k ? 0 : -1}
                          inert={isFocused}
                          onFocus={() => setRov(k)}
                          onKeyDown={(e) => onKeyNav(e, c)}
                          onClick={() => (mode === "m" && isFocused ? shut() : open(c))}
                          aria-label={`${c.m.name}, ${c.m.role}. ${pad(c.i + 1)} of ${pad(c.n)}. Open profile`}
                        >
                          <span className="gx-panel" />
                          <svg className="gx-glow" viewBox="0 0 260 364" aria-hidden>
                            <polygon points={POLY} />
                          </svg>
                          <svg className="gx-edge" viewBox="0 0 260 364" aria-hidden>
                            <polygon points={POLY} />
                          </svg>
                          <span className="gx-ph">
                            {c.m.photo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img alt="" loading="lazy" decoding="async" width={196} height={226} src={c.m.photo} />
                            ) : (
                              <span className="gx-mono" aria-hidden>
                                {initials(c.m.name)}
                              </span>
                            )}
                          </span>
                          <span className="gx-idx">{idx}</span>
                          <span className="gx-info">
                            <span className="gx-nm">{c.m.name}</span>
                            <span className="gx-pill">{c.m.role}</span>
                          </span>
                          <span className="gx-ft">
                            <span>{c.set === "core" ? c.deptName : groupLabels[c.set]}</span>
                            <span>{c.set === "core" ? `T${pad(c.tier)}` : "TCB"}</span>
                          </span>
                          <span className="gx-glare" />
                        </button>
                        <div className="gx-face gx-back" role="group" aria-label={`${c.m.name}, profile`} inert={!isFocused}>
                          <span className="gx-panel" />
                          <svg className="gx-edge" viewBox="0 0 260 364" aria-hidden>
                            <polygon points={POLY} />
                          </svg>
                          <div className="gx-bk">
                            <div className="gx-bk-top">
                              <span>Council file</span>
                              <span>{idx}</span>
                            </div>
                            <h4 className="gx-bk-nm">{c.m.name}</h4>
                            <span className="gx-pill">{c.m.role}</span>
                            {c.m.bio && <p className="gx-bio">{c.m.bio}</p>}
                            <dl className="gx-meta">
                              <dt>Department</dt>
                              <dd>{c.deptName}</dd>
                              <dt>Session</dt>
                              <dd>{c.m.session}</dd>
                            </dl>
                            <div className="gx-row">
                              <div className="gx-links">
                                {c.m.linkedin && (
                                  <a className="gx-lk" href={c.m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${c.m.name} on LinkedIn`}>
                                    {Icon.linkedin}
                                  </a>
                                )}
                                {c.m.github && (
                                  <a className="gx-lk" href={c.m.github} target="_blank" rel="noopener noreferrer" aria-label={`${c.m.name} on GitHub`}>
                                    {Icon.github}
                                  </a>
                                )}
                                <button type="button" className="gx-lk gx-more" onClick={() => onProfile(c.m)} aria-label={`${c.m.name}: profile and achievements`}>
                                  +
                                </button>
                              </div>
                              <button type="button" className="gx-close" onClick={() => shut()}>
                                Flip back
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {mode === "m" && (
        <div className="gx-snav">
          <button type="button" onClick={() => step(-1)} disabled={cur <= 0} aria-label="Previous card">
            ←
          </button>
          <span aria-live="polite">{active.length ? `${pad(cur + 1)} / ${pad(active.length)}` : "—"}</span>
          <button type="button" onClick={() => step(1)} disabled={cur >= active.length - 1} aria-label="Next card">
            →
          </button>
        </div>
      )}
      <p className="gx-hint">
        {mode === "d3" ? (
          <>
            Drag to orbit<i>·</i>Click a card to flip<i>·</i>Arrow keys to move
          </>
        ) : mode === "m" ? (
          <>
            Swipe for the next card<i>·</i>Tap to flip
          </>
        ) : (
          <>Click a card to flip it</>
        )}
      </p>
      <p className="sr-only" aria-live="polite">
        {msg}
      </p>
    </div>
  );
}
