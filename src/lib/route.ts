/**
 * ShipMotionPath: the one route of the Digital Odyssey.
 *
 * The route is written as SVG path data (cubic Béziers) on a 1000 × 640 sea chart with three
 * staggered horizontal zones, joined into one S:
 *   zone 1 (left → right): Awakening, the Voyage, Community Harbor
 *   zone 2 (right → left): Technology Citadel, Event Harbor
 *   zone 3 (left → right): Living Archive, Hall of Stars, the Council, Final Harbor
 *
 * The same geometry draws the chart in the navigation, the glowing pathway on the water and the
 * path the 3D ship sails, so the three can never disagree. Everything here is pure maths (no DOM),
 * sampled once at module load.
 */

export const CHART_W = 1000;
export const CHART_H = 640;

type Pt = [number, number];
/** One cubic Bézier: control 1, control 2, end (the start is the previous segment's end). */
type Seg = [Pt, Pt, Pt];

const START: Pt = [90, 120];
const SEGS: Seg[] = [
  [[250, 70], [330, 150], [430, 110]], // 0 → Voyage
  [[540, 70], [650, 160], [760, 130]], // 1 → Community Harbor
  [[880, 100], [975, 160], [960, 240]], // 2 bend down the east side
  [[945, 310], [860, 335], [760, 328]], // 3
  [[700, 324], [680, 318], [640, 320]], // 4 → Technology Citadel
  [[520, 326], [430, 360], [300, 345]], // 5 → Event Harbor
  [[200, 333], [70, 330], [45, 420]], // 6 bend down the west side
  [[25, 490], [110, 535], [230, 540]], // 7 → Living Archive
  [[330, 544], [390, 515], [470, 520]], // 8 → Hall of Stars
  [[560, 526], [610, 540], [690, 535]], // 9 → the Council
  [[780, 530], [830, 545], [920, 560]], // 10 → Final Harbor
];

/** For each destination, the index of the segment it sits at the end of (-1 = the start). */
const STOP_SEG = [-1, 0, 1, 4, 5, 7, 8, 9, 10];

/** SVG path data for the whole route, in chart coordinates. */
export const ROUTE_D = (() => {
  let d = `M${START[0]} ${START[1]}`;
  for (const [a, b, c] of SEGS) d += ` C${a[0]} ${a[1]} ${b[0]} ${b[1]} ${c[0]} ${c[1]}`;
  return d;
})();

const PER_SEG = 48;

function cubic(p0: Pt, [p1, p2, p3]: Seg, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

/** Dense polyline of the route with its cumulative arc length, built once. */
const SAMPLES = (() => {
  const xs: number[] = [START[0]];
  const ys: number[] = [START[1]];
  const segEnd: number[] = [];
  let p0 = START;
  for (const s of SEGS) {
    for (let k = 1; k <= PER_SEG; k++) {
      const [x, y] = cubic(p0, s, k / PER_SEG);
      xs.push(x);
      ys.push(y);
    }
    segEnd.push(xs.length - 1);
    p0 = s[2];
  }
  const len = new Float64Array(xs.length);
  for (let i = 1; i < xs.length; i++) len[i] = len[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), len, segEnd };
})();

/** Total length of the route in chart units. */
export const ROUTE_LENGTH = SAMPLES.len[SAMPLES.len.length - 1];

/** Where each destination sits along the route, as a fraction 0…1 of its length. */
export const STOP_T: number[] = STOP_SEG.map((s) => (s < 0 ? 0 : SAMPLES.len[SAMPLES.segEnd[s]] / ROUTE_LENGTH));

/** Index k with arr[k] <= v < arr[k + 1]. */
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

export type RoutePoint = {
  /** chart coordinates */
  x: number;
  y: number;
  /** heading in the chart plane, radians (0 = east, +π/2 = south / down the chart) */
  angle: number;
};

/** Point and heading at fraction t (0…1) of the route's length. */
export function routeAt(t: number, out: RoutePoint = { x: 0, y: 0, angle: 0 }): RoutePoint {
  const { xs, ys, len } = SAMPLES;
  const v = Math.min(Math.max(t, 0), 1) * ROUTE_LENGTH;
  const k = Math.min(bracket(len, v), xs.length - 2);
  const seg = Math.max(len[k + 1] - len[k], 1e-6);
  const f = (v - len[k]) / seg;
  out.x = xs[k] + (xs[k + 1] - xs[k]) * f;
  out.y = ys[k] + (ys[k + 1] - ys[k]) * f;
  // Heading over a short window, so it turns smoothly rather than segment by segment.
  const a = Math.max(k - 2, 0);
  const b = Math.min(k + 3, xs.length - 1);
  out.angle = Math.atan2(ys[b] - ys[a], xs[b] - xs[a]);
  return out;
}

/** Evenly spaced points along the route (for the pathway on the water and its markers). */
export function routePoints(count: number): RoutePoint[] {
  const pts: RoutePoint[] = [];
  for (let i = 0; i < count; i++) pts.push(routeAt(i / (count - 1)));
  return pts;
}

/** The three zones of the chart, for labels on the map. */
export const ZONES = [
  { name: "Open Ocean", x: 90, y: 62 },
  { name: "Citadel Approach", x: 910, y: 392 },
  { name: "Inner Citadel", x: 90, y: 600 },
] as const;

// ---------------------------------------------------------------- chart → world

/** World units per chart unit. The sea is the x/z plane, y is up. */
export const WORLD_SCALE = 0.5;

/** Chart point to the world's x/z plane (chart centre at the origin, chart "down" = +z). */
export function toWorld(x: number, y: number): [number, number] {
  return [(x - CHART_W / 2) * WORLD_SCALE, (y - CHART_H / 2) * WORLD_SCALE];
}

/**
 * Docking: inside each section the ship stays moored at that section's destination for the
 * first part of the read, then sails to the next one during the rest of it. `f` is the
 * journey position (0 at the first destination, STOP_T.length - 1 at the last).
 */
export function dockedRouteT(f: number) {
  const n = STOP_T.length;
  if (f <= 0) return STOP_T[0];
  if (f >= n - 1) return STOP_T[n - 1];
  const i = Math.floor(f);
  const u = f - i;
  const DOCK = 0.42;
  const w = Math.min(Math.max((u - DOCK) / (1 - DOCK), 0), 1);
  const e = w * w * (3 - 2 * w);
  return STOP_T[i] + (STOP_T[i + 1] - STOP_T[i]) * e;
}
