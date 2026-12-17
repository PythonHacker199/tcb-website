import * as THREE from "three";
import { STOPS } from "@/lib/voyage";
import { ROUTE_LENGTH, routeAt, STOP_T, toWorld, WORLD_SCALE, type RoutePoint } from "@/lib/route";

/**
 * Shared pieces of the persistent world: the brand palette (the site's cobalt-and-ice tokens),
 * uniforms every shader reads, a seeded random generator and the chart → world helpers.
 */

export const PAL = {
  night: "#091026",
  deep: "#0b132b",
  navy: "#101b3d",
  cobalt: "#1e3a8a",
  cobalt2: "#2b54b8",
  electric: "#3b7be3",
  ice: "#c9def9",
  ice2: "#e7f0fc",
  white: "#f5f8fe",
  lavender: "#b3a4db",
  lavender2: "#d5ccf0",
  muted: "#b4c4e4",
  slate: "#425378",
} as const;

/** Direction the moonlight comes from (world space): high, from the far north-west. */
export const MOON = new THREE.Vector3(-0.35, 0.42, -0.84).normalize();

/** Uniforms shared by every shader of the world. */
export const SHARED = {
  uTime: { value: 0 },
  /** 0…1: the Awakening reveal (signal → lit ocean) */
  uReveal: { value: 0 },
  /** whether things may move (0 under reduced motion) */
  uMotion: { value: 1 },
  uMoon: { value: MOON },
  /** 0…1: the Awakening signal ring sweeping out from the ship */
  uSignal: { value: 0 },
};

/** Live values the world computes once per frame and every part reads. */
export const live = {
  /** the ship's world position and heading (yaw, radians) */
  ship: new THREE.Vector3(),
  yaw: 0,
  /** route fraction of the ship */
  t: 0,
};

/** Small seeded PRNG so the world is the same on every load (and render stays pure). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tmp: RoutePoint = { x: 0, y: 0, angle: 0 };

/** World x/z and yaw of the route at fraction t. Yaw turns an object modelled facing +x onto the route. */
export function worldAt(t: number) {
  routeAt(t, tmp);
  const [x, z] = toWorld(tmp.x, tmp.y);
  return { x, z, yaw: -tmp.angle, angle: tmp.angle };
}

/**
 * Each destination's island: beside the route just past its dock, on the side of the screen the
 * ship sails on (so the ship moors next to it, and the island never sits behind the text).
 */
export const ISLANDS = STOPS.map((s, i) => {
  // 13 world units ahead of the mooring point, 7 to the outer side of the route.
  const ahead = (13 / WORLD_SCALE) / ROUTE_LENGTH;
  const t = Math.min(STOP_T[i] + ahead, 1);
  const p = worldAt(t);
  // Ship's right in the world (heading × up), for a heading (cos a, sin a) on the x/z plane.
  const rx = -Math.sin(p.angle);
  const rz = Math.cos(p.angle);
  const side = s.lane === "left" ? -1 : 1;
  const off = 7;
  return { x: p.x + rx * off * side, z: p.z + rz * off * side, yaw: p.yaw, index: i };
});

/** The citadel stands between the second and third zones of the chart. */
export const CITADEL = (() => {
  const [x, z] = toWorld(585, 432);
  return { x, z };
})();

/** sRGB hex → linear THREE.Color (THREE.Color does the conversion). */
export const col = (hex: string) => new THREE.Color(hex);

let glow: THREE.Texture | null = null;
/** A soft round glow, drawn once and shared by every halo sprite. */
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  return glow;
}
