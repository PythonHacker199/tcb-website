"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { STOPS, journey } from "@/lib/voyage";

/**
 * The 3D universe behind the whole page. One WebGL scene, fixed to the screen:
 *
 * - a deep starfield in a long tube along the flight path,
 * - a nebula that drifts and shifts colour as you travel,
 * - one planet per section of the site, at the screen edges, so it drifts past while you read,
 * - a faint data grid far below.
 *
 * The camera flies forward with `journey.f` (VoyageRoute measures the sections and writes it),
 * so every section is one leg of the same flight. Scrolling fast adds a little warp (wider field
 * of view, bigger stars). Colours come from the theme tokens and follow a theme switch.
 *
 * Cost control: one canvas, no post-processing, capped pixel ratio, fewer stars on small
 * screens, paused while the Events Grand Prix (its own 3D scene) fills the screen, and a still
 * frame redrawn only on scroll under prefers-reduced-motion.
 */

/** World units between two planets along the flight path. */
const SPACING = 70;
/** How far ahead of the camera a planet sits while its section is being read. */
const AHEAD = 48;
const N = STOPS.length;
const FOV = 55;
const START_Z = 40;

// ---------------------------------------------------------------- palette (theme tokens)

const PAL = {
  canvas: new THREE.Color("#121212"),
  accent: new THREE.Color("#13cdce"),
  deep: new THREE.Color("#0b5b7e"),
  azure: new THREE.Color("#02364f"),
  gold: new THREE.Color("#d9b26b"),
  highlight: new THREE.Color("#13cdce"),
  white: new THREE.Color("#eef4f6"),
};
type Key = keyof typeof PAL;

function syncPalette() {
  const cs = getComputedStyle(document.documentElement);
  const read = (c: THREE.Color, v: string) => {
    const s = cs.getPropertyValue(v).trim();
    if (/^(#|rgb)/.test(s)) c.set(s);
  };
  read(PAL.canvas, "--color-canvas");
  read(PAL.accent, "--color-accent");
  read(PAL.deep, "--color-azure-2");
  read(PAL.azure, "--color-azure");
  read(PAL.gold, "--color-gold");
  read(PAL.highlight, "--color-highlight");
  read(PAL.white, "--color-ink");
}

/** Uniforms every material shares: time and warp tick once per frame for the whole scene. */
const SHARED = { uTime: { value: 0 }, uWarp: { value: 0 }, uPixel: { value: 1 }, uShift: { value: 0 } };

/** Small seeded PRNG so the starfield is the same on every load (and render stays pure). */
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

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

// ---------------------------------------------------------------- stars

const STAR_VERT = /* glsl */ `
  attribute float aSize; attribute float aSeed; attribute float aTint;
  uniform float uTime; uniform float uWarp; uniform float uPixel;
  uniform vec3 uWhite; uniform vec3 uAccent; uniform vec3 uGold;
  varying vec3 vColor; varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = -mv.z;
    gl_Position = projectionMatrix * mv;
    float tw = 0.6 + 0.4 * sin(uTime * (0.7 + aSeed * 2.4) + aSeed * 40.0);
    gl_PointSize = clamp(aSize * uPixel * (1.0 + uWarp * 1.8) * (95.0 / max(d, 1.0)), 0.0, 10.0 * uPixel);
    vColor = aTint < 0.5 ? uWhite : (aTint < 1.5 ? uAccent : uGold);
    vAlpha = tw * smoothstep(430.0, 150.0, d) * smoothstep(0.5, 8.0, d);
  }
`;
const STAR_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(vColor, a * a * vAlpha);
    #include <colorspace_fragment>
  }
`;

function Stars({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const rand = rng(7);
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const seed = new Float32Array(count);
    const tint = new Float32Array(count);
    const zMax = START_Z + 60;
    const zMin = START_Z - SPACING * (N - 1) - AHEAD - 420;
    for (let i = 0; i < count; i++) {
      const r = 12 + Math.pow(rand(), 0.7) * 230;
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.72;
      pos[i * 3 + 2] = zMin + rand() * (zMax - zMin);
      size[i] = 0.7 + Math.pow(rand(), 3) * 2.6;
      seed[i] = rand();
      const t = rand();
      tint[i] = t < 0.74 ? 0 : t < 0.93 ? 1 : 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    g.setAttribute("aTint", new THREE.BufferAttribute(tint, 1));
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: { ...SHARED, uWhite: { value: PAL.white }, uAccent: { value: PAL.accent }, uGold: { value: PAL.gold } },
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

// ---------------------------------------------------------------- nebula (screen-filling, follows the camera)

const NEBULA_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NEBULA_FRAG = /* glsl */ `
  uniform float uTime; uniform float uShift;
  uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uBg;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = vUv * vec2(3.2, 2.0);
    vec3 q = vec3(p + vec2(uShift * 0.32, 0.0), uTime * 0.006 + uShift * 0.05);
    float n = fbm(q + fbm(q * 1.6 + 3.1));
    float m = fbm(q * 2.2 - 1.7);
    vec3 col = uBg;
    col = mix(col, uA, smoothstep(0.42, 0.95, n) * 0.62);
    col = mix(col, uB, smoothstep(0.58, 1.0, m) * 0.26);
    col += uC * pow(smoothstep(0.6, 1.0, n * m * 1.7), 2.0) * 0.22;
    // keep the middle of the screen, where the text sits, calmer than the edges
    float edge = smoothstep(0.08, 0.85, length((vUv - 0.5) * vec2(1.7, 1.15)));
    col = mix(uBg + (col - uBg) * 0.45, col, edge);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function Nebula() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NEBULA_VERT,
        fragmentShader: NEBULA_FRAG,
        uniforms: { ...SHARED, uA: { value: PAL.deep }, uB: { value: PAL.accent }, uC: { value: PAL.gold }, uBg: { value: PAL.canvas } },
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(camera.position);
    m.quaternion.copy(camera.quaternion);
    m.translateZ(-420);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[1700, 1050]} />
    </mesh>
  );
}

// ---------------------------------------------------------------- data grid far below

const GRID_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GRID_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform vec3 uCam;
  varying vec3 vWorld;
  void main() {
    vec2 g = vWorld.xz / 9.0;
    vec2 w = fwidth(g);
    vec2 l = smoothstep(w * 1.5, vec2(0.0), abs(fract(g) - 0.5) - 0.5 + w * 1.5);
    float line = max(l.x, l.y);
    float d = distance(vWorld.xz, uCam.xz);
    float a = line * smoothstep(220.0, 40.0, d) * 0.16;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

function DataGrid() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GRID_VERT,
        fragmentShader: GRID_FRAG,
        uniforms: { uColor: { value: PAL.accent }, uCam: { value: new THREE.Vector3() } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.set(camera.position.x, -30, camera.position.z - 120);
    (m.material as THREE.ShaderMaterial).uniforms.uCam.value.copy(camera.position);
  });

  return (
    <mesh ref={mesh} material={material} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false}>
      <planeGeometry args={[700, 520]} />
    </mesh>
  );
}

// ---------------------------------------------------------------- planets

type PlanetDef = { a: Key; b: Key; rim: Key; r: number; side: -1 | 0 | 1; y: number; ring: boolean; tilt: number; moon: boolean };

/** One per stop, in STOPS order. Sides alternate so a planet never sits behind the same edge twice in a row. */
const PLANETS: PlanetDef[] = [
  { a: "azure", b: "accent", rim: "accent", r: 10, side: -1, y: -15, ring: false, tilt: 0.25, moon: true }, // Launch Pad
  { a: "deep", b: "accent", rim: "accent", r: 7, side: 1, y: 4, ring: false, tilt: -0.3, moon: true }, // Community Planet
  { a: "azure", b: "gold", rim: "highlight", r: 8, side: -1, y: -1, ring: true, tilt: 0.42, moon: false }, // Tech Constellation
  { a: "deep", b: "white", rim: "accent", r: 6, side: 1, y: 5, ring: false, tilt: -0.2, moon: true }, // Events Grand Prix
  { a: "azure", b: "deep", rim: "gold", r: 8.5, side: -1, y: 2, ring: false, tilt: 0.3, moon: true }, // Archive Nebula
  { a: "deep", b: "gold", rim: "gold", r: 8, side: 1, y: -2, ring: true, tilt: -0.5, moon: false }, // Hall of Stars
  { a: "azure", b: "accent", rim: "accent", r: 7, side: -1, y: 3, ring: false, tilt: 0.2, moon: true }, // Crew Station
  { a: "deep", b: "accent", rim: "highlight", r: 22, side: 0, y: -30, ring: false, tilt: 0.1, moon: false }, // Mission Control
];

/** Each planet's fade (0 far away or behind the camera, 1 in view), written by its frame loop. */
const FADES = PLANETS.map(() => ({ value: 0 }));

const PLANET_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vView; varying vec3 vObj;
  void main() {
    vObj = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const PLANET_FRAG = /* glsl */ `
  uniform vec3 uA; uniform vec3 uB; uniform vec3 uRim; uniform vec3 uBg;
  uniform float uTime; uniform float uSeed; uniform float uFade;
  varying vec3 vN; varying vec3 vView; varying vec3 vObj;
  ${NOISE}
  void main() {
    vec3 p = normalize(vObj);
    float n = fbm(p * 2.3 + vec3(uSeed, uSeed * 0.6, uTime * 0.012));
    float bands = sin(p.y * 7.0 + n * 5.5) * 0.5 + 0.5;
    vec3 col = mix(uA, uB, smoothstep(0.3, 0.9, bands * 0.5 + n * 0.7));
    vec3 L = normalize(vec3(-0.55, 0.45, 0.7));
    float diff = max(dot(vN, L), 0.0);
    float rim = pow(1.0 - max(dot(vN, vView), 0.0), 3.0);
    // a faint latitude / longitude lattice: the "tech" in every world
    float lon = atan(p.z, p.x) / 6.28318;
    float grid = smoothstep(0.47, 0.5, abs(fract(p.y * 9.0) - 0.5)) + smoothstep(0.48, 0.5, abs(fract(lon * 30.0) - 0.5));
    col = col * (0.07 + 0.93 * diff) + uRim * (rim * 0.95 + grid * 0.2 * (0.25 + diff));
    gl_FragColor = vec4(mix(uBg, col, uFade), 1.0);
    #include <colorspace_fragment>
  }
`;
const ATMO_FRAG = /* glsl */ `
  uniform vec3 uRim; uniform float uFade;
  varying vec3 vN;
  void main() {
    float i = pow(max(0.7 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0), 2.4);
    gl_FragColor = vec4(uRim, 1.0) * i * 1.1 * uFade;
    #include <colorspace_fragment>
  }
`;
const RING_VERT = /* glsl */ `varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uIn; uniform float uOut; uniform float uFade;
  varying float vR;
  void main() {
    float t = (vR - uIn) / (uOut - uIn);
    float bands = 0.35 + 0.4 * sin(t * 38.0) * sin(t * 11.0 + 1.0) + 0.25 * sin(t * 90.0);
    float a = clamp(bands, 0.0, 1.0) * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.86, t) * 0.55 * uFade;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;
const FLAT_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uAlpha; uniform float uFade;
  void main() {
    gl_FragColor = vec4(uColor, uAlpha * uFade);
    #include <colorspace_fragment>
  }
`;
const FLAT_VERT = /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function Planet({ def, index, segments }: { def: PlanetDef; index: number; segments: number }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);

  const mats = useMemo(() => {
    const planet = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
      uniforms: {
        ...SHARED,
        uA: { value: PAL[def.a] },
        uB: { value: PAL[def.b] },
        uRim: { value: PAL[def.rim] },
        uBg: { value: PAL.canvas },
        uSeed: { value: index * 3.7 },
        uFade: FADES[index],
      },
    });
    const atmo = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: { uRim: { value: PAL[def.rim] }, uFade: FADES[index] },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: { uColor: { value: PAL[def.rim] }, uIn: { value: def.r * 1.35 }, uOut: { value: def.r * 2.15 }, uFade: FADES[index] },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const orbit = new THREE.ShaderMaterial({
      vertexShader: FLAT_VERT,
      fragmentShader: FLAT_FRAG,
      uniforms: { uColor: { value: PAL[def.rim] }, uAlpha: { value: 0.28 }, uFade: FADES[index] },
      transparent: true,
      depthWrite: false,
    });
    const moonMat = new THREE.ShaderMaterial({
      vertexShader: FLAT_VERT,
      fragmentShader: FLAT_FRAG,
      uniforms: { uColor: { value: PAL.white }, uAlpha: { value: 0.9 }, uFade: FADES[index] },
      transparent: true,
    });
    return { planet, atmo, ring, orbit, moonMat };
  }, [def, index]);

  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useFrame((state, dt) => {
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
    g.position.set(x, y, z);
    g.scale.setScalar(def.side === 0 ? 1 : scale);

    const fade = THREE.MathUtils.smoothstep(d, def.side === 0 ? -6 : 8, def.side === 0 ? 10 : 34) * (1 - THREE.MathUtils.smoothstep(d, 95, 210)) * (narrow && def.side !== 0 ? 0.6 : 1);
    FADES[index].value = fade;
    g.visible = fade > 0.002;
    if (body.current) body.current.rotation.y += dt * 0.05;
    if (moon.current) {
      const t = state.clock.elapsedTime * 0.35 + index;
      moon.current.position.set(Math.cos(t) * def.r * 1.75, Math.sin(t) * def.r * 0.28, Math.sin(t) * def.r * 1.75);
    }
  });

  return (
    <group ref={group} rotation={[0, 0, def.tilt]}>
      <mesh ref={body} material={mats.planet}>
        <sphereGeometry args={[def.r, segments, Math.round(segments * 0.75)]} />
      </mesh>
      <mesh material={mats.atmo} scale={1.14}>
        <sphereGeometry args={[def.r, 32, 24]} />
      </mesh>
      {def.ring && (
        <mesh material={mats.ring} rotation={[Math.PI / 2.3, 0, 0]}>
          <ringGeometry args={[def.r * 1.35, def.r * 2.15, 96, 1]} />
        </mesh>
      )}
      {def.moon && (
        <>
          <mesh material={mats.orbit} rotation={[Math.PI / 2 - 0.16, 0, 0]}>
            <torusGeometry args={[def.r * 1.75, 0.035, 4, 120]} />
          </mesh>
          <mesh ref={moon} material={mats.moonMat}>
            <icosahedronGeometry args={[def.r * 0.13, 1]} />
          </mesh>
        </>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- camera rig

function Rig({ reduce }: { reduce: boolean }) {
  const st = useRef({ z: START_Z, px: 0, py: 0, tx: 0, ty: 0, speed: 0, lastY: 0, fov: FOV, first: true });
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
    } else {
      s.z = THREE.MathUtils.damp(s.z, target, 3, dt);
      s.speed = THREE.MathUtils.damp(s.speed, Math.min(v / 2600, 1), 3.5, dt);
      s.px = THREE.MathUtils.damp(s.px, s.tx, 1.8, dt);
      s.py = THREE.MathUtils.damp(s.py, s.ty, 1.8, dt);
      SHARED.uTime.value += dt;
    }
    const t = SHARED.uTime.value;
    cam.position.set(s.px * 2.4 + Math.sin(t * 0.13) * 0.6, s.py * 1.5 + Math.cos(t * 0.11) * 0.4, s.z);
    cam.lookAt(s.px * 0.8, s.py * 0.5, s.z - 100);
    const fov = FOV + s.speed * 13;
    if (Math.abs(fov - cam.fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    SHARED.uWarp.value = s.speed;
    SHARED.uPixel.value = dpr;
    SHARED.uShift.value = journey.f;
  });

  return null;
}

/** Theme tokens into the shared palette (the scene background is PAL.canvas itself), now and on every theme switch. */
function Theme() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const apply = () => {
      syncPalette();
      invalidate();
    };
    apply();
    const obs = new MutationObserver(apply);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, [invalidate]);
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
      camera={{ fov: FOV, near: 0.5, far: 700, position: [0, 0, START_Z] }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      fallback={null}
    >
      <primitive attach="background" object={PAL.canvas} />
      <Theme />
      {reduce && <RedrawOnScroll />}
      <Rig reduce={reduce} />
      <Nebula />
      <DataGrid />
      <Stars count={small ? 2200 : 5200} />
      {PLANETS.map((def, i) => (
        <Planet key={STOPS[i].id} def={def} index={i} segments={small ? 40 : 64} />
      ))}
    </Canvas>
  );
}
