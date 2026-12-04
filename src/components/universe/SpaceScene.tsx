"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { STOPS, journey } from "@/lib/voyage";

/**
 * The universe behind the whole page, drawn to look like the real thing rather than a neon
 * illustration. One WebGL scene, fixed to the screen:
 *
 * - a sky dome: thousands of faint background stars, a Milky Way band with dark dust lanes, a
 *   few dim emission and reflection nebulae, and the odd meteor streaking past,
 * - a deep field of nearer stars in true star colours (blue-white to orange) that slide past as
 *   you fly, so the scroll feels like travel,
 * - drifting, tumbling asteroids at the sides of the flight path,
 * - one planet per section of the site, at the screen edges: Earth (with its Moon), Mars, Saturn
 *   and its rings, a cratered moon, Jupiter (with the Great Red Spot and a moon), Neptune, Venus
 *   and finally Earth again as the home horizon. Every surface is procedural (no image files),
 *   lit by one distant sun from the upper right, so each world has a real day side, a terminator
 *   and a dark night side (with city lights on Earth). Clouds and gas bands drift, the planets
 *   spin, the moons orbit.
 *
 * The camera flies forward with `journey.f` (VoyageRoute measures the sections and writes it).
 * Scrolling fast widens the field of view a little for a sense of speed.
 *
 * Cost control: one canvas, no post-processing, capped pixel ratio, fewer stars, rocks and
 * polygons on small screens, planets hidden while far away, paused while the Events Grand Prix
 * (its own 3D scene) fills the screen, and a still frame redrawn only on scroll under
 * prefers-reduced-motion.
 */

/** World units between two planets along the flight path. */
const SPACING = 70;
/** How far ahead of the camera a planet sits while its section is being read. */
const AHEAD = 48;
const N = STOPS.length;
const FOV = 55;
const START_Z = 40;
/** Background of space itself: almost black with a hint of blue. */
const SPACE = "#020307";

/** Direction towards the sun (world space): far to the right and a little above, so every world shows a day side and a night side. */
const SUN = new THREE.Vector3(0.82, 0.3, 0.46).normalize();

/** Uniforms every material shares: time, warp, pixel ratio, whether things may move, the sun. */
const SHARED = {
  uTime: { value: 0 },
  uWarp: { value: 0 },
  uPixel: { value: 1 },
  uMotion: { value: 1 },
  uSun: { value: SUN },
};

/** Small seeded PRNG so the starfield and rocks are the same on every load (and render stays pure). */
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

/** Value noise, fbm, sRGB to linear. Colours in the shaders are written as sRGB, like CSS. */
const COMMON = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
`;

// ---------------------------------------------------------------- sky dome (background stars, Milky Way, nebulae, meteors)

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vDir = w.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform float uTime; uniform float uMotion;
  varying vec3 vDir;
  ${COMMON}

  // One layer of point stars on the celestial sphere: a random star in some cells of a 3D grid.
  float starLayer(vec3 d, float scale, float density, float size) {
    vec3 c = d * scale;
    vec3 id = floor(c);
    vec3 f = fract(c);
    float h = hash(id);
    if (h > density) return 0.0;
    vec3 o = vec3(hash(id + 11.3), hash(id + 27.1), hash(id + 41.7)) * 0.7 + 0.15;
    float r = length(f - o);
    float b = pow(hash(id + 5.9), 6.0) * 0.85 + 0.15;
    return b * exp(-r * r / (size * size));
  }

  // A meteor: a short bright streak that crosses part of the sky once every few seconds.
  float meteor(vec2 uv, float k, float period) {
    float t = uTime + k * 3.7;
    float cycle = floor(t / period);
    float local = t - cycle * period;
    if (local > 0.9) return 0.0;
    float s = local / 0.9;
    vec3 rnd = vec3(hash(vec3(cycle, k, 1.0)), hash(vec3(cycle, k, 2.0)), hash(vec3(cycle, k, 3.0)));
    vec2 start = vec2(rnd.x * 1.8 - 0.9, rnd.y * 0.5 + 0.15);
    vec2 dir = normalize(vec2(-0.75 - rnd.z * 0.5, -0.42));
    vec2 head = start + dir * s * 0.55;
    vec2 tail = head - dir * 0.2 * min(s * 3.0, 1.0);
    vec2 pa = uv - tail; vec2 ba = head - tail;
    float hh = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float dist = length(pa - ba * hh);
    return exp(-dist * dist / 0.0000045) * hh * hh * sin(3.14159 * s);
  }

  void main() {
    vec3 d = normalize(vDir);

    // Milky Way: a band across the sky with a brighter core, mottled light and dark dust lanes.
    vec3 G = normalize(vec3(0.7, -0.7, 0.18));
    float lat = dot(d, G);
    float band = exp(-lat * lat / 0.05);
    float core = exp(-lat * lat / 0.012) * smoothstep(0.2, 1.0, dot(d, normalize(vec3(0.55, 0.62, -0.56))));
    float mottled = fbm(d * 5.0 + 3.0);
    float dust = smoothstep(0.42, 0.72, fbm(d * 9.0 + vec3(1.7, 4.2, 0.3))) * exp(-lat * lat / 0.008);
    vec3 milky = lin(mix(vec3(0.62, 0.68, 0.82), vec3(0.95, 0.86, 0.72), core));
    vec3 col = milky * (band * (0.035 + 0.06 * mottled) + core * 0.06) * (1.0 - dust * 0.85);

    // Two faint nebulae: a reddish emission cloud and a bluish reflection cloud.
    float n1 = exp(-pow(distance(d, normalize(vec3(-0.62, 0.3, -0.72))) / 0.32, 2.0)) * smoothstep(0.45, 0.85, fbm(d * 6.0 + 9.0));
    float n2 = exp(-pow(distance(d, normalize(vec3(0.66, -0.38, -0.65))) / 0.28, 2.0)) * smoothstep(0.4, 0.85, fbm(d * 7.0 - 4.0));
    col += lin(vec3(0.62, 0.22, 0.2)) * n1 * 0.04 + lin(vec3(0.3, 0.42, 0.75)) * n2 * 0.05;

    // Background stars, denser along the Milky Way.
    float dense = 0.22 + band * 0.5;
    float s = starLayer(d, 150.0, dense * 0.5, 0.075) + starLayer(d, 320.0, dense, 0.09) * 0.55;
    float temp = hash(floor(d * 150.0) + 3.3);
    vec3 starCol = temp < 0.2 ? vec3(0.75, 0.84, 1.0) : (temp > 0.85 ? vec3(1.0, 0.85, 0.66) : vec3(1.0, 0.97, 0.93));
    col += lin(starCol) * s;

    // Meteors, in a flat projection of the view direction.
    vec2 uv = d.xy / max(-d.z, 0.2);
    float m = meteor(uv, 0.0, 9.0) + meteor(uv, 1.0, 13.0) + meteor(uv, 2.0, 17.0);
    col += vec3(0.85, 0.92, 1.0) * m * uMotion;

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function Sky() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: { uTime: SHARED.uTime, uMotion: SHARED.uMotion },
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[500, 48, 32]} />
    </mesh>
  );
}

// ---------------------------------------------------------------- near stars (true star colours)

const STAR_VERT = /* glsl */ `
  attribute float aSize; attribute float aSeed; attribute vec3 aColor;
  uniform float uTime; uniform float uWarp; uniform float uPixel;
  varying vec3 vColor; varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = -mv.z;
    gl_Position = projectionMatrix * mv;
    float tw = 0.82 + 0.18 * sin(uTime * (1.2 + aSeed * 3.0) + aSeed * 40.0);
    gl_PointSize = clamp(aSize * uPixel * (1.0 + uWarp * 1.4) * (70.0 / max(d, 1.0)), 0.0, 6.0 * uPixel);
    vColor = pow(aColor, vec3(2.2));
    vAlpha = tw * smoothstep(430.0, 160.0, d) * smoothstep(0.5, 6.0, d);
  }
`;
const STAR_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = exp(-r * r * 26.0);
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Rough real-star colour mix: most stars white to yellow-white, some blue-white, a few orange and red. */
const STAR_COLORS: [number, [number, number, number]][] = [
  [0.14, [0.72, 0.8, 1.0]],
  [0.62, [1.0, 0.98, 0.95]],
  [0.84, [1.0, 0.93, 0.8]],
  [0.96, [1.0, 0.8, 0.6]],
  [1.0, [1.0, 0.66, 0.52]],
];

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const rand = rng(7);
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const seed = new Float32Array(count);
    const color = new Float32Array(count * 3);
    const zMax = START_Z + 60;
    const zMin = START_Z - SPACING * (N - 1) - AHEAD - 420;
    for (let i = 0; i < count; i++) {
      const r = 14 + Math.pow(rand(), 0.6) * 240;
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.72;
      pos[i * 3 + 2] = zMin + rand() * (zMax - zMin);
      size[i] = 0.6 + Math.pow(rand(), 4) * 2.4;
      seed[i] = rand();
      const t = rand();
      const c = (STAR_COLORS.find(([p]) => t <= p) ?? STAR_COLORS[1])[1];
      color.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(color, 3));
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: { uTime: SHARED.uTime, uWarp: SHARED.uWarp, uPixel: SHARED.uPixel },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

// ---------------------------------------------------------------- asteroids drifting at the sides of the flight path

/** Scratch object for composing instance matrices (module level, outside React). */
const ROCK = new THREE.Object3D();

function Asteroids({ count }: { count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  const { geometry, rocks } = useMemo(() => {
    const rand = rng(99);
    // One lumpy rock shape, shared by every instance (each is scaled and turned differently).
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.72 + 0.28 * Math.sin(v.x * 3.1 + 1.3) * Math.cos(v.y * 2.7) + 0.12 * Math.sin(v.z * 7.0);
      v.multiplyScalar(k);
      p.setXYZ(i, v.x * 1.25, v.y * 0.85, v.z);
    }
    geo.computeVertexNormals();
    const zMax = START_Z - 10;
    const zMin = START_Z - SPACING * (N - 1) - AHEAD - 40;
    const list = Array.from({ length: count }, () => {
      const side = rand() < 0.5 ? -1 : 1;
      return {
        x: side * (24 + rand() * 46),
        y: (rand() - 0.5) * 56,
        z: zMin + rand() * (zMax - zMin),
        s: 0.18 + Math.pow(rand(), 3) * 1.5,
        rx: rand() * 6.28,
        ry: rand() * 6.28,
        sx: (rand() - 0.5) * 0.7,
        sy: (rand() - 0.5) * 0.7,
        drift: rand() * 6.28,
      };
    });
    return { geometry: geo, rocks: list };
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const t = SHARED.uTime.value;
    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i];
      ROCK.position.set(r.x + Math.sin(t * 0.06 + r.drift) * 1.6, r.y + Math.cos(t * 0.05 + r.drift) * 1.2, r.z);
      ROCK.rotation.set(r.rx + t * r.sx, r.ry + t * r.sy, 0);
      ROCK.scale.setScalar(r.s);
      ROCK.updateMatrix();
      m.setMatrixAt(i, ROCK.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color="#5e574f" roughness={0.97} metalness={0} flatShading />
    </instancedMesh>
  );
}

// ---------------------------------------------------------------- planets

/** Surface types the planet shader knows (uKind). */
const KIND = { earth: 0, mars: 1, saturn: 2, moon: 3, jupiter: 4, neptune: 5, venus: 6 } as const;
type Kind = keyof typeof KIND;

type PlanetDef = {
  kind: Kind;
  r: number;
  side: -1 | 0 | 1;
  y: number;
  tilt: number;
  spin: number;
  seed: number;
  ring?: boolean;
  /** A small rocky moon orbiting the planet: [size as a share of r, orbit radius as a share of r]. */
  moon?: [number, number];
};

/** One per stop, in STOPS order. Sides alternate so a planet never sits behind the same edge twice in a row. */
const PLANETS: PlanetDef[] = [
  { kind: "earth", r: 10, side: -1, y: -15, tilt: 0.41, spin: 0.05, seed: 1.3, moon: [0.27, 2.3] }, // Launch Pad
  { kind: "mars", r: 6.5, side: 1, y: 4, tilt: -0.44, spin: 0.06, seed: 4.1 }, // Community Planet
  { kind: "saturn", r: 7, side: -1, y: -1, tilt: 0.47, spin: 0.08, seed: 2.2, ring: true }, // Tech Constellation
  { kind: "moon", r: 5.5, side: 1, y: 5, tilt: -0.1, spin: 0.03, seed: 7.7 }, // Events Grand Prix
  { kind: "jupiter", r: 10, side: -1, y: 2, tilt: 0.05, spin: 0.09, seed: 3.4, moon: [0.09, 1.9] }, // Archive Nebula
  { kind: "neptune", r: 7.5, side: 1, y: -2, tilt: -0.5, spin: 0.07, seed: 5.6 }, // Hall of Stars
  { kind: "venus", r: 7, side: -1, y: 3, tilt: 0.05, spin: 0.02, seed: 6.2 }, // Crew Station
  { kind: "earth", r: 22, side: 0, y: -30, tilt: 0.2, spin: 0.015, seed: 8.9 }, // Mission Control: home
];

/** Atmosphere colour (sRGB) and strength per kind; 0 means none. */
const ATMOS: Record<Kind, [string, number]> = {
  earth: ["#5b8fff", 1.15],
  mars: ["#d9906b", 0.35],
  saturn: ["#e8d6a8", 0.3],
  moon: ["#000000", 0],
  jupiter: ["#e6d2b0", 0.3],
  neptune: ["#6a9cff", 0.85],
  venus: ["#f2dca6", 0.7],
};

/** Per-planet values the frame loop writes and the shaders read (module level, outside React state). */
const FADES = PLANETS.map(() => ({ value: 0 }));
const CENTERS = PLANETS.map(() => ({ value: new THREE.Vector3() }));
const RADII = PLANETS.map(() => ({ value: 1 }));

const PLANET_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vWN; varying vec3 vWPos;
  void main() {
    vObj = position;
    vWN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWPos = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const PLANET_FRAG = /* glsl */ `
  uniform float uKind; uniform float uSeed; uniform float uTime; uniform float uFade; uniform float uBump;
  uniform vec3 uSun; uniform vec3 uAtmo; uniform float uAtmoK;
  varying vec3 vObj; varying vec3 vWN; varying vec3 vWPos;
  ${COMMON}

  vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }

  // Impact craters from a 3D cell pattern: a dark bowl with a raised, bright rim. Returns height.
  float craters(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p);
    float h = 0.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 c = i + g;
      if (hash(c + 9.1) > 0.55) continue;
      vec3 o = vec3(hash(c), hash(c + 13.1), hash(c + 27.7));
      float r = 0.18 + 0.3 * hash(c + 5.3);
      float d = length(g + o - f) / r;
      h += -0.7 * smoothstep(1.0, 0.0, d) * (1.0 - d * d * 0.5) + 0.45 * smoothstep(0.7, 1.0, d) * smoothstep(1.35, 1.0, d);
    }
    return h;
  }

  // Bump mapping from screen-space derivatives: tilts the normal along the height's slope.
  vec3 bump(vec3 N, vec3 pos, float h, float k) {
    vec3 dpdx = dFdx(pos); vec3 dpdy = dFdy(pos);
    float dhdx = dFdx(h); float dhdy = dFdy(h);
    vec3 r1 = cross(dpdy, N); vec3 r2 = cross(N, dpdx);
    float det = dot(dpdx, r1);
    vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
    return normalize(abs(det) * N - k * grad);
  }

  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

  void main() {
    vec3 p = normalize(vObj);
    vec3 N = normalize(vWN);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = uSun;
    int kind = int(uKind + 0.5);

    vec3 albedo = vec3(0.5);
    float height = 0.0;
    float ocean = 0.0;
    float lights = 0.0;
    float clouds = 0.0;
    float gas = 0.0;
    float wrap = 0.0;

    if (kind == 0) {
      // Earth: oceans, continents (green, dry, desert, mountain), ice caps, moving clouds.
      vec3 q = p * 1.7 + uSeed;
      float h = fbm(q) * 0.65 + fbm(q * 3.1 + 2.0) * 0.35;
      float land = smoothstep(0.5, 0.525, h);
      float lat = abs(p.y);
      float dry = fbm(q * 2.0 + 7.0);
      vec3 sea = mix(vec3(0.02, 0.07, 0.19), vec3(0.05, 0.2, 0.33), smoothstep(0.4, 0.5, h));
      vec3 green = mix(vec3(0.13, 0.22, 0.08), vec3(0.24, 0.27, 0.12), dry);
      vec3 ground = mix(green, vec3(0.62, 0.5, 0.33), smoothstep(0.5, 0.68, dry + (0.28 - abs(lat - 0.3)) * 0.7));
      ground = mix(ground, vec3(0.38, 0.34, 0.3), smoothstep(0.6, 0.7, h));
      float ice = smoothstep(0.8, 0.86, lat + (fbm(q * 4.0) - 0.5) * 0.16);
      albedo = mix(mix(sea, ground, land), vec3(0.92, 0.95, 0.98), ice);
      ocean = (1.0 - land) * (1.0 - ice);
      height = land * (h - 0.5) * 2.0 * (1.0 - ice);
      vec3 cp = rotY(p, uTime * 0.01) * 2.3 + uSeed * 2.0;
      clouds = smoothstep(0.55, 0.8, fbm(cp + fbm(cp * 2.0 + 5.0) * 0.7));
      float city = step(0.8, hash(floor(p * 160.0))) * smoothstep(0.45, 0.6, fbm(q * 3.0 + 11.0));
      lights = land * (1.0 - ice) * (1.0 - clouds) * city;
    } else if (kind == 1) {
      // Mars: rusty dust, darker basalt regions, craters, small polar caps.
      vec3 q = p * 1.8 + uSeed;
      float h = fbm(q);
      albedo = mix(vec3(0.45, 0.19, 0.08), vec3(0.66, 0.38, 0.21), smoothstep(0.35, 0.72, h));
      albedo = mix(albedo, vec3(0.22, 0.11, 0.07), smoothstep(0.55, 0.75, fbm(q * 1.3 + 4.0)) * 0.65);
      float c = craters(p * 6.0 + uSeed) * 0.6 + craters(p * 15.0 + uSeed * 2.0) * 0.35;
      albedo *= 1.0 + c * 0.12;
      albedo = mix(albedo, vec3(0.93, 0.88, 0.84), smoothstep(0.88, 0.92, abs(p.y) + (fbm(q * 5.0) - 0.5) * 0.08));
      height = c + h * 0.6;
    } else if (kind == 3) {
      // A grey, cratered moon with dark maria.
      float h = fbm(p * 1.5 + uSeed);
      float maria = smoothstep(0.5, 0.62, h);
      albedo = mix(vec3(0.56, 0.55, 0.53), vec3(0.27, 0.265, 0.26), maria);
      float c = craters(p * 5.0 + uSeed) + craters(p * 11.0 + uSeed) * 0.6 + craters(p * 24.0 + uSeed) * 0.35;
      albedo *= 1.0 + c * 0.16;
      height = c;
    } else {
      // Gas and cloud worlds: bands that flow at different speeds by latitude, stirred by turbulence.
      gas = 1.0;
      vec3 rp = rotY(p, uTime * 0.025 * (0.6 + 0.4 * sin(p.y * 9.0)));
      float turbK = kind == 4 ? 2.2 : (kind == 2 ? 0.6 : (kind == 5 ? 1.1 : 2.6));
      float freq = kind == 4 ? 11.0 : (kind == 2 ? 15.0 : (kind == 5 ? 8.0 : 5.0));
      vec3 tq = vec3(rp.x * 2.5, rp.y * 10.0, rp.z * 2.5) + uSeed + uTime * 0.008;
      float swirl = fbm(tq * 2.2 + 4.0);
      float turb = fbm(tq + vec3(swirl * 1.6, 0.0, swirl * 1.6));
      float fine = fbm(vec3(rp.x * 7.0, rp.y * 40.0, rp.z * 7.0) + swirl * 2.0 + uSeed);
      float b = rp.y * freq + turb * turbK + (fine - 0.5) * turbK * 0.35;
      float v = sin(b) * 0.5 + 0.5;
      float w = sin(b * 2.3 + 1.0) * 0.5 + 0.5;
      if (kind == 4) {
        albedo = mix(vec3(0.76, 0.64, 0.5), vec3(0.94, 0.89, 0.8), v);
        albedo = mix(albedo, vec3(0.55, 0.36, 0.24), smoothstep(0.6, 1.0, w) * 0.7);
        albedo *= 0.88 + 0.24 * fine;
        // The Great Red Spot, carried along with its band.
        float e = length((rp - normalize(vec3(0.62, -0.33, 0.71))) * vec3(1.0, 2.3, 1.0));
        albedo = mix(albedo, vec3(0.9, 0.82, 0.7), smoothstep(0.3, 0.22, e) * 0.25);
        albedo = mix(albedo, mix(vec3(0.66, 0.32, 0.2), vec3(0.78, 0.45, 0.3), fine), smoothstep(0.22, 0.12, e) * 0.85);
      } else if (kind == 2) {
        albedo = mix(vec3(0.78, 0.68, 0.48), vec3(0.91, 0.84, 0.65), v);
        albedo = mix(albedo, vec3(0.66, 0.56, 0.4), smoothstep(0.65, 1.0, w) * 0.4);
        albedo *= 0.94 + 0.12 * fine;
        albedo = mix(albedo, vec3(0.5, 0.55, 0.6), smoothstep(0.82, 0.95, abs(rp.y)) * 0.5);
      } else if (kind == 5) {
        albedo = mix(vec3(0.13, 0.26, 0.6), vec3(0.27, 0.44, 0.8), v * 0.7);
        float e = length((rp - normalize(vec3(0.5, -0.38, 0.78))) * vec3(1.0, 2.0, 1.0));
        albedo = mix(albedo, vec3(0.06, 0.12, 0.34), smoothstep(0.14, 0.08, e));
        float streak = smoothstep(0.7, 0.82, fbm(vec3(rp.x * 3.0, rp.y * 22.0, rp.z * 3.0) + uSeed + uTime * 0.02));
        albedo = mix(albedo, vec3(0.9, 0.94, 1.0), streak * 0.75);
      } else {
        albedo = mix(vec3(0.78, 0.67, 0.46), vec3(0.95, 0.9, 0.76), v * 0.7 + swirl * 0.3);
        wrap = 0.35;
      }
    }

    // Light: sunlight on the day side, a soft terminator, a near-black night side.
    vec3 n = uBump > 0.0 ? bump(N, vWPos, height, uBump) : N;
    float ndl = dot(n, L);
    float diff = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);
    float dayN = smoothstep(-0.15, 0.25, dot(N, L));
    vec3 sun = vec3(1.0, 0.97, 0.92) * 1.7;
    vec3 a = lin(albedo);
    a = mix(a, vec3(0.85), clouds * 0.85);
    vec3 col = a * diff * sun + a * 0.004;
    if (gas > 0.0) col *= mix(0.35, 1.0, pow(max(dot(N, V), 0.0), 0.5)); // limb darkening
    vec3 H = normalize(L + V);
    col += sun * pow(max(dot(N, H), 0.0), 70.0) * 0.45 * ocean * (1.0 - clouds) * step(0.0, ndl);
    col += lin(vec3(1.0, 0.72, 0.38)) * lights * (1.0 - dayN) * 0.9;

    // Atmosphere seen at the limb, only where sunlight reaches.
    float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    col += lin(uAtmo) * fres * uAtmoK * smoothstep(-0.25, 0.45, dot(N, L)) * 1.1;

    gl_FragColor = vec4(aces(col), uFade);
    #include <colorspace_fragment>
  }
`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uAtmo; uniform float uAtmoK; uniform float uFade; uniform vec3 uSun;
  varying vec3 vWN; varying vec3 vWPos;
  void main() {
    vec3 N = normalize(vWN);
    vec3 V = normalize(cameraPosition - vWPos);
    // Back faces of a slightly bigger shell: brightest just outside the planet's edge, fading out.
    float t = smoothstep(0.0, -0.34, dot(N, V));
    float lit = smoothstep(-0.3, 0.55, dot(N, uSun));
    vec3 c = pow(uAtmo, vec3(2.2)) * pow(t, 2.2) * lit * uAtmoK * 0.9;
    gl_FragColor = vec4(c * uFade, 1.0);
    #include <colorspace_fragment>
  }
`;

const RING_VERT = /* glsl */ `
  varying float vR; varying vec3 vWPos; varying vec3 vWN;
  void main() {
    vR = length(position.xy);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWPos = w.xyz;
    vWN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const RING_FRAG = /* glsl */ `
  uniform float uIn; uniform float uOut; uniform float uFade; uniform vec3 uSun; uniform vec3 uCenter; uniform float uRadius;
  varying float vR; varying vec3 vWPos; varying vec3 vWN;
  ${COMMON}
  void main() {
    float t = (vR - uIn) / (uOut - uIn);
    // Saturn's ring structure: faint C ring, bright B ring, the Cassini Division, A ring with the Encke Gap.
    float c = smoothstep(0.0, 0.04, t) * smoothstep(0.26, 0.2, t) * 0.25;
    float b = smoothstep(0.24, 0.3, t) * smoothstep(0.63, 0.6, t) * 0.9;
    float aR = smoothstep(0.67, 0.7, t) * smoothstep(0.97, 0.94, t) * 0.6 * smoothstep(0.004, 0.012, abs(t - 0.88));
    float fine = 0.75 + 0.25 * sin(t * 420.0) * sin(t * 133.0 + 1.0) + 0.1 * (noise(vec3(t * 300.0, 0.0, 0.0)) - 0.5);
    float alpha = clamp((c + b + aR) * fine, 0.0, 1.0);
    vec3 col = mix(vec3(0.6, 0.56, 0.5), vec3(0.86, 0.78, 0.64), smoothstep(0.2, 0.55, t));
    // Shadow of the planet on the rings: does the way to the sun pass through the planet?
    vec3 oc = vWPos - uCenter;
    float bb = dot(oc, uSun);
    float cc = dot(oc, oc) - uRadius * uRadius;
    float shadow = (bb < 0.0 && bb * bb - cc > 0.0) ? 0.08 : 1.0;
    float light = (0.3 + 0.7 * abs(dot(normalize(vWN), uSun))) * shadow;
    gl_FragColor = vec4(lin(col) * light * 1.35, alpha * uFade);
    #include <colorspace_fragment>
  }
`;

function planetMaterial(kind: Kind, seed: number, fade: { value: number }, bump: number) {
  const [atmo, k] = ATMOS[kind];
  return new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    uniforms: {
      uTime: SHARED.uTime,
      uSun: SHARED.uSun,
      uKind: { value: KIND[kind] },
      uSeed: { value: seed },
      uFade: fade,
      uBump: { value: bump },
      uAtmo: { value: new THREE.Color(atmo) },
      uAtmoK: { value: k },
    },
    transparent: true,
  });
}

function Planet({ def, index, segments }: { def: PlanetDef; index: number; segments: number }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);

  const mats = useMemo(() => {
    const bumpK = def.kind === "earth" ? 0.03 : def.kind === "mars" || def.kind === "moon" ? 0.07 : 0;
    const planet = planetMaterial(def.kind, def.seed, FADES[index], bumpK * def.r);
    const [atmoColor, atmoK] = ATMOS[def.kind];
    const atmo = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: { uAtmo: { value: new THREE.Color(atmoColor) }, uAtmoK: { value: atmoK }, uFade: FADES[index], uSun: SHARED.uSun },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uIn: { value: def.r * 1.24 },
        uOut: { value: def.r * 2.3 },
        uFade: FADES[index],
        uSun: SHARED.uSun,
        uCenter: CENTERS[index],
        uRadius: RADII[index],
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const moonMat = planetMaterial("moon", def.seed * 3.1, FADES[index], 0.06 * def.r * (def.moon?.[0] ?? 0.2));
    return { planet, atmo, ring, moonMat };
  }, [def, index]);

  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const cam = state.camera as THREE.PerspectiveCamera;
    const aspect = cam.aspect || 1;
    const narrow = aspect < 1;
    const scale = THREE.MathUtils.clamp(aspect / 1.6, 0.5, 1);
    const z = START_Z - index * SPACING - AHEAD;
    const d = cam.position.z - z; // distance ahead of the camera
    // Keep the planet at the same place on screen (an edge) at any distance, so far planets never
    // drift in behind the text; up close it holds its world x and slides off the edge as it passes.
    const halfW = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.max(d, 30) * aspect;
    const x = def.side * halfW * (narrow ? 1.22 : index === 0 ? 1.02 : 0.84);
    const y = def.y * (def.side === 0 ? 1 : scale) * (Math.max(d, 30) / AHEAD);
    const s = def.side === 0 ? 1 : scale;
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    CENTERS[index].value.set(x, y, z);
    RADII[index].value = def.r * s;

    const fade = THREE.MathUtils.smoothstep(d, def.side === 0 ? -6 : 8, def.side === 0 ? 10 : 34) * (1 - THREE.MathUtils.smoothstep(d, 95, 210)) * (narrow && def.side !== 0 ? 0.7 : 1);
    FADES[index].value = fade;
    g.visible = fade > 0.002;
    const t = SHARED.uTime.value;
    if (body.current) body.current.rotation.y = t * def.spin + def.seed;
    if (moon.current && def.moon) {
      const a = t * 0.22 + index * 1.7;
      const or = def.r * def.moon[1];
      moon.current.position.set(Math.cos(a) * or, Math.sin(a) * or * 0.18, Math.sin(a) * or);
      moon.current.rotation.y = a;
    }
  });

  const atmoK = ATMOS[def.kind][1];
  return (
    <group ref={group} rotation={[0, 0, def.tilt]}>
      <mesh ref={body} material={mats.planet} renderOrder={1}>
        <sphereGeometry args={[def.r, segments, Math.round(segments * 0.75)]} />
      </mesh>
      {atmoK > 0 && (
        <mesh material={mats.atmo} scale={def.kind === "earth" || def.kind === "venus" ? 1.06 : 1.04} renderOrder={2}>
          <sphereGeometry args={[def.r, 48, 32]} />
        </mesh>
      )}
      {def.ring && (
        <mesh material={mats.ring} rotation={[Math.PI / 2.35, 0, 0]} renderOrder={3}>
          <ringGeometry args={[def.r * 1.24, def.r * 2.3, 160, 1]} />
        </mesh>
      )}
      {def.moon && (
        <mesh ref={moon} material={mats.moonMat} renderOrder={1}>
          <sphereGeometry args={[def.r * def.moon[0], 32, 24]} />
        </mesh>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- camera rig

function Rig({ reduce }: { reduce: boolean }) {
  const st = useRef({ z: START_Z, px: 0, py: 0, tx: 0, ty: 0, speed: 0, lastY: 0, first: true });
  const dpr = useThree((s) => s.viewport.dpr);

  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      st.current.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      st.current.ty = (e.clientY / window.innerHeight - 0.5) * -2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const cam = state.camera as THREE.PerspectiveCamera;
    const target = START_Z - journey.f * SPACING;
    const sy = window.scrollY;
    if (s.first) {
      s.first = false;
      s.z = target;
      s.lastY = sy;
    }
    const v = Math.abs(sy - s.lastY) / Math.max(dt, 1 / 120);
    s.lastY = sy;

    if (reduce) {
      s.z = target;
      s.speed = 0;
      SHARED.uMotion.value = 0;
    } else {
      s.z = THREE.MathUtils.damp(s.z, target, 3, dt);
      s.speed = THREE.MathUtils.damp(s.speed, Math.min(v / 2600, 1), 3.5, dt);
      s.px = THREE.MathUtils.damp(s.px, s.tx, 1.8, dt);
      s.py = THREE.MathUtils.damp(s.py, s.ty, 1.8, dt);
      SHARED.uTime.value += dt;
    }
    const t = SHARED.uTime.value;
    // A slow idle drift and roll so space never sits still, plus a little pointer parallax.
    cam.position.set(s.px * 2.4 + Math.sin(t * 0.13) * 0.9, s.py * 1.5 + Math.cos(t * 0.11) * 0.6, s.z);
    cam.lookAt(s.px * 0.8 + Math.sin(t * 0.07) * 1.2, s.py * 0.5 + Math.cos(t * 0.05) * 0.8, s.z - 100);
    cam.rotateZ(Math.sin(t * 0.045) * 0.012);
    const fov = FOV + s.speed * 13;
    if (Math.abs(fov - cam.fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    SHARED.uWarp.value = s.speed;
    SHARED.uPixel.value = dpr;
  });

  return null;
}

/** Under reduced motion the scene is a still frame, redrawn only when the page scrolls. */
function RedrawOnScroll() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => invalidate());
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [invalidate]);
  return null;
}

export default function SpaceScene() {
  const [reduce] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [small] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [live, setLive] = useState(true);

  // Pause while the Events Grand Prix covers the screen (it runs its own 3D scene).
  useEffect(() => {
    let raf = 0;
    let last = true;
    const tick = () => {
      const on = !journey.racing;
      if (on !== last) {
        last = on;
        setLive(on);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={reduce ? "demand" : live ? "always" : "never"}
      dpr={small ? [1, 1.25] : [1, 1.5]}
      camera={{ fov: FOV, near: 0.5, far: 900, position: [0, 0, START_Z] }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      fallback={null}
    >
      <color attach="background" args={[SPACE]} />
      <fog attach="fog" args={[SPACE, 70, 230]} />
      <ambientLight intensity={0.03} />
      <directionalLight position={[SUN.x * 100, SUN.y * 100, SUN.z * 100]} intensity={2.6} color="#fff6ea" />
      {reduce && <RedrawOnScroll />}
      <Rig reduce={reduce} />
      <Sky />
      <Stars count={small ? 1800 : 4200} />
      <Asteroids count={small ? 50 : 140} />
      {PLANETS.map((def, i) => (
        <Planet key={STOPS[i].id} def={def} index={i} segments={small ? 48 : 80} />
      ))}
    </Canvas>
  );
}
