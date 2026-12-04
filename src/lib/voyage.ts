/**
 * The journey: Byte's starship flies one route through the whole page. Each section of the
 * site is a planet ("stop"). This file holds the stops, the pure geometry of the flight path
 * and the live journey state, so the ship, the planets, the route line, the jump control and
 * the 3D universe behind the page all read the same numbers.
 */

export type Lane = "left" | "right" | "center";

export type Stop = {
  /** id of the section element the island belongs to */
  id: string;
  name: string;
  /** short label for compact navigation */
  short: string;
  /** which margin lane the route runs in alongside this section */
  lane: Lane;
};

export const STOPS: Stop[] = [
  { id: "top", name: "Launch Pad", short: "Launch", lane: "left" },
  { id: "about", name: "Community Planet", short: "Community", lane: "left" },
  { id: "domains", name: "Tech Constellation", short: "Domains", lane: "right" },
  { id: "events", name: "Events Grand Prix", short: "Events", lane: "left" },
  { id: "history", name: "Archive Nebula", short: "History", lane: "right" },
  { id: "leaderboard", name: "Hall of Stars", short: "Leaderboard", lane: "left" },
  { id: "team", name: "Crew Station", short: "Crew", lane: "right" },
  { id: "harbor", name: "Mission Control", short: "Contact", lane: "center" },
];

/**
 * Live journey state, written every frame by VoyageRoute's loop and read by the 3D universe
 * (deliberately not React state: it changes every frame).
 * - f: continuous position along the stops, 0 at the first planet, STOPS.length - 1 at the last
 * - racing: the Events Grand Prix fills the screen, so the universe can pause
 */
export const journey = { f: 0, racing: false };

/** Viewport width from which the page margins are wide enough to fly in. */
export const ROUTE_MIN_WIDTH = 1340;
/** Distance of the margin lanes from the viewport edge, px. */
export const LANE_INSET = 36;
/** Where on screen the ship rides, as a fraction of the viewport height. */
export const SHIP_LINE = 0.55;

/** Measured layout of one stop's section, in document coordinates (px). */
export type StopBox = { top: number; bottom: number; padTop: number; padBottom: number };

export type Island = { x: number; y: number };

export type Route = {
  /** polyline points of the route */
  xs: Float64Array;
  ys: Float64Array;
  /** cumulative length along the polyline at each point */
  len: Float64Array;
  total: number;
  islands: Island[];
  /** SVG path data for the whole route */
  d: string;
  startY: number;
  endY: number;
};

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Build the route from the measured sections.
 *
 * The route runs straight down a margin lane next to each section, and only changes lane in
 * the empty padding between two sections (an S-curve), so it never crosses text. The final
 * harbour sits centred below the closing call to action, which is the one place the route
 * leaves the margins.
 */
export function buildRoute(boxes: StopBox[], width: number): Route {
  const laneX = (l: Lane) => (l === "left" ? LANE_INSET : l === "right" ? width - LANE_INSET : width / 2);
  const last = STOPS.length - 1;

  const islands: Island[] = STOPS.map((s, i) => {
    const b = boxes[i];
    if (i === 0) return { x: laneX(s.lane), y: b.bottom - 120 }; // launch port, low in the hero
    if (i === last) return { x: laneX(s.lane), y: b.bottom + 64 }; // below the closing CTA
    return { x: laneX(s.lane), y: b.top + Math.max(b.padTop, 40) + 14 }; // beside the section's eyebrow
  });

  const xs: number[] = [islands[0].x];
  const ys: number[] = [islands[0].y];
  const push = (x: number, y: number) => {
    if (y <= ys[ys.length - 1] + 0.5) return;
    xs.push(x);
    ys.push(y);
  };

  for (let i = 1; i <= last; i++) {
    const from = laneX(STOPS[i - 1].lane);
    const to = laneX(STOPS[i].lane);
    if (from === to) {
      push(to, islands[i].y);
      continue;
    }
    // Lane change inside the gap between two sections (or just below the CTA for the end).
    const prev = boxes[i - 1];
    const cur = boxes[i];
    let c0: number;
    let c1: number;
    if (i === last) {
      c0 = cur.bottom + 8;
      c1 = islands[i].y;
    } else {
      c0 = prev.bottom - prev.padBottom * 0.7;
      c1 = cur.top + cur.padTop * 0.55;
      if (c1 - c0 < 60) c1 = c0 + 60;
    }
    push(from, c0);
    const steps = 56;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      push(from + (to - from) * smootherstep(t), c0 + (c1 - c0) * t);
    }
    push(to, islands[i].y);
  }

  const n = xs.length;
  const len = new Float64Array(n);
  for (let k = 1; k < n; k++) len[k] = len[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]);

  let d = `M${xs[0].toFixed(1)} ${ys[0].toFixed(1)}`;
  for (let k = 1; k < n; k++) d += `L${xs[k].toFixed(1)} ${ys[k].toFixed(1)}`;

  return {
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    len,
    total: len[n - 1] ?? 0,
    islands,
    d,
    startY: ys[0],
    endY: ys[n - 1],
  };
}

/** Index k such that arr[k] <= v < arr[k+1] (arr ascending). */
function bracket(arr: Float64Array, v: number) {
  let lo = 0;
  let hi = arr.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= v) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Distance along the route at which it reaches document height y. */
export function lengthAtY(r: Route, y: number) {
  if (y <= r.startY) return 0;
  if (y >= r.endY) return r.total;
  const k = bracket(r.ys, y);
  const t = (y - r.ys[k]) / Math.max(r.ys[k + 1] - r.ys[k], 1e-6);
  return r.len[k] + (r.len[k + 1] - r.len[k]) * t;
}

/** Point and heading (radians, 0 = pointing right, +π/2 = pointing down) at distance s. */
export function pointAt(r: Route, s: number) {
  const n = r.xs.length;
  if (n < 2) return { x: r.xs[0] ?? 0, y: r.ys[0] ?? 0, angle: Math.PI / 2 };
  const v = Math.min(Math.max(s, 0), r.total);
  const k = Math.min(bracket(r.len, v), n - 2);
  const seg = Math.max(r.len[k + 1] - r.len[k], 1e-6);
  const t = (v - r.len[k]) / seg;
  const dx = r.xs[k + 1] - r.xs[k];
  const dy = r.ys[k + 1] - r.ys[k];
  return { x: r.xs[k] + dx * t, y: r.ys[k] + dy * t, angle: Math.atan2(dy, dx) };
}

/** Which stop the reader is at: the last island at or above the reading line. */
export function activeStop(islandYs: number[], readingY: number) {
  let idx = 0;
  for (let i = 0; i < islandYs.length; i++) if (islandYs[i] <= readingY + 4) idx = i;
  return idx;
}
