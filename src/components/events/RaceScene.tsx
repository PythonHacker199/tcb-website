"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Grid, Stars, Trail } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { checkpointU } from "@/lib/content/derive";
import type { ClubEvent } from "@/lib/content/types";
import { useCssColor } from "@/lib/theme";

export type RaceEvent = ClubEvent & { color: string };
import Car from "../three/Car";
import { TRACK_WIDTH, frameAt, makeCurve, offsetCurve, ribbon, seeded, trackBounds } from "../three/track";

export type RaceState = { p: number; target: number; u: number; speed: number };
export type MinimapData = { d: string; viewBox: string; gates: { x: number; y: number; color: string }[] };

const glow = (hex: string, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });

/** Pill-shaped text label drawn to a canvas, used as a camera-facing sprite. */
function makeLabel(index: string, title: string, year: string, color: string) {
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk").trim() || "monospace";
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = `600 44px ${fam}, monospace`;
  g.font = font;
  const parts = [`${index}  `, title, `  ${year}`];
  const widths = parts.map((p) => g.measureText(p).width);
  const pad = 34;
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + pad * 2);
  const h = 84;
  c.width = w;
  c.height = h;
  g.font = font;
  g.fillStyle = "rgba(6,8,14,0.82)";
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(2, 2, w - 4, h - 4, h / 2 - 2);
  g.fill();
  g.stroke();
  g.textBaseline = "middle";
  let x = pad;
  [color, "#ffffff", "rgba(255,255,255,0.5)"].forEach((col, i) => {
    g.fillStyle = col;
    g.fillText(parts[i], x, h / 2 + 2);
    x += widths[i];
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: w / h };
}

function smoothstep(a: number, b: number, x: number) {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ---------------- Track surface, kerbs, dashes, neon edges ---------------- */
function Track({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const road = useMemo(() => ribbon(curve, { width: TRACK_WIDTH, y: 0.02 }), [curve]);
  const edgeL = useMemo(() => new THREE.TubeGeometry(offsetCurve(curve, TRACK_WIDTH / 2 + 0.55, 0.08), 700, 0.05, 6, true), [curve]);
  const edgeR = useMemo(() => new THREE.TubeGeometry(offsetCurve(curve, -TRACK_WIDTH / 2 - 0.55, 0.08), 700, 0.05, 6, true), [curve]);
  const kerbs = useRef<THREE.InstancedMesh>(null);
  const dashes = useRef<THREE.InstancedMesh>(null);
  const len = curve.getLength();
  const kerbCount = Math.floor(len / 1.1);
  const dashCount = Math.floor(len / 3);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const red = new THREE.Color("#b3202b");
    const white = new THREE.Color("#d9e2e6");
    if (kerbs.current) {
      for (let i = 0; i < kerbCount; i++) {
        const { p, t, n } = frameAt(curve, i / kerbCount);
        for (const side of [0, 1]) {
          const s = side ? 1 : -1;
          o.position.copy(p).addScaledVector(n, s * (TRACK_WIDTH / 2 + 0.22)).setY(0.04);
          o.rotation.set(0, Math.atan2(t.x, t.z), 0);
          o.updateMatrix();
          const k = i * 2 + side;
          kerbs.current.setMatrixAt(k, o.matrix);
          kerbs.current.setColorAt(k, i % 2 ? red : white);
        }
      }
      kerbs.current.instanceMatrix.needsUpdate = true;
      if (kerbs.current.instanceColor) kerbs.current.instanceColor.needsUpdate = true;
    }
    if (dashes.current) {
      for (let i = 0; i < dashCount; i++) {
        const { p, t } = frameAt(curve, i / dashCount);
        o.position.copy(p).setY(0.035);
        o.rotation.set(0, Math.atan2(t.x, t.z), 0);
        o.updateMatrix();
        dashes.current.setMatrixAt(i, o.matrix);
      }
      dashes.current.instanceMatrix.needsUpdate = true;
    }
  }, [curve, kerbCount, dashCount]);

  const roadMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1b1d20", roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide }), []);

  return (
    <group>
      <mesh geometry={road} material={roadMat} />
      <instancedMesh ref={kerbs} args={[undefined, undefined, kerbCount * 2]}>
        <boxGeometry args={[0.45, 0.06, 1.05]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={dashes} args={[undefined, undefined, dashCount]} material={glow("#ffffff", 0.45)}>
        <boxGeometry args={[0.1, 0.01, 1.2]} />
      </instancedMesh>
      <mesh geometry={edgeL} material={glow("#3b7be3", 1.5)} />
      <mesh geometry={edgeR} material={glow("#2b54b8", 1.4)} />
    </group>
  );
}

/* ---------------- Start / finish line with F1-style start lights ---------------- */
function StartLine({ curve, race }: { curve: THREE.CatmullRomCurve3; race: RefObject<RaceState> }) {
  const { p, t } = useMemo(() => frameAt(curve, 0), [curve]);
  const lights = useRef<(THREE.Mesh | null)[]>([]);
  const checker = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d")!;
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 4; y++) {
        g.fillStyle = (x + y) % 2 ? "#0b0c10" : "#f5f6fa";
        g.fillRect(x * 16, y * 16, 16, 16);
      }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  const on = useMemo(() => glow("#ff2d3d", 3.5), []);
  const off = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a1215", roughness: 0.4 }), []);

  useFrame(() => {
    const pr = race.current?.p ?? 0;
    const lit = pr < 0.055 ? Math.min(5, Math.floor((pr / 0.05) * 6)) : 0;
    lights.current.forEach((m, i) => {
      if (m) m.material = i < lit ? on : off;
    });
  });

  const span = TRACK_WIDTH + 2.4;
  return (
    <group position={p} rotation={[0, Math.atan2(t.x, t.z), 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[1.4, TRACK_WIDTH]} />
        <meshStandardMaterial map={checker} roughness={0.7} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * span) / 2, 2.4, 0]}>
          <boxGeometry args={[0.3, 4.8, 0.3]} />
          <meshStandardMaterial color="#1c1f22" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 4.8, 0]}>
        <boxGeometry args={[span + 0.3, 0.7, 0.4]} />
        <meshStandardMaterial color="#16181a" metalness={0.5} roughness={0.4} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} ref={(el) => { lights.current[i] = el; }} position={[(i - 2) * 0.8, 4.8, -0.22]} material={off}>
          <sphereGeometry args={[0.2, 16, 16]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------- Checkpoint gates (one per event) ---------------- */
function Gate({ curve, u, ev, index }: { curve: THREE.CatmullRomCurve3; u: number; ev: RaceEvent; index: number }) {
  const { p, t } = useMemo(() => frameAt(curve, u), [curve, u]);
  const ring = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => glow(ev.color, 1.1), [ev.color]);
  const label = useMemo(
    () => makeLabel(String(index + 1).padStart(2, "0"), ev.title, ev.year, ev.color),
    [index, ev.title, ev.year, ev.color],
  );
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.8;
  });
  const span = TRACK_WIDTH + 1.6;
  return (
    <group position={p} rotation={[0, Math.atan2(t.x, t.z), 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[(s * span) / 2, 0, 0]}>
          <mesh position={[0, 2.7, 0]}>
            <boxGeometry args={[0.32, 5.4, 0.32]} />
            <meshStandardMaterial color="#1c1f22" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.7, 0.17]} material={mat}>
            <boxGeometry args={[0.06, 5.2, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 5.6, 0]} material={mat}>
        <boxGeometry args={[span + 0.3, 0.36, 0.3]} />
      </mesh>
      <mesh ref={ring} position={[0, 7.3, 0]} material={mat}>
        <torusGeometry args={[0.85, 0.06, 12, 48]} />
      </mesh>
      <sprite position={[0, 9.0, 0]} scale={[1.25 * label.aspect, 1.25, 1]}>
        <spriteMaterial map={label.tex} transparent depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  );
}

/* ---------------- Skyline of glowing "data towers" around the circuit ---------------- */
function Towers({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const rnd = seeded(42);
    const samples = Array.from({ length: 160 }, (_, i) => curve.getPointAt(i / 160));
    const out: { x: number; z: number; w: number; h: number; c: number }[] = [];
    let guard = 0;
    while (out.length < 70 && guard++ < 2000) {
      const x = -60 + rnd() * 110;
      const z = -60 + rnd() * 90;
      if (samples.some((s) => Math.hypot(s.x - x, s.z - z) < 7)) continue;
      out.push({ x, z, w: 1 + rnd() * 2.2, h: 1.5 + rnd() * rnd() * 16, c: Math.floor(rnd() * 3) });
    }
    return out;
  }, [curve]);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const cols = ["#3b7be3", "#2b54b8", "#b4c4e4"].map((c) => new THREE.Color(c).multiplyScalar(1.2));
    items.forEach((it, i) => {
      o.position.set(it.x, it.h / 2, it.z);
      o.scale.set(it.w, it.h, it.w);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      bodies.current?.setMatrixAt(i, o.matrix);
      o.position.set(it.x, it.h + 0.04, it.z);
      o.scale.set(it.w * 1.02, 0.08, it.w * 1.02);
      o.updateMatrix();
      caps.current?.setMatrixAt(i, o.matrix);
      caps.current?.setColorAt(i, cols[it.c]);
    });
    if (bodies.current) bodies.current.instanceMatrix.needsUpdate = true;
    if (caps.current) {
      caps.current.instanceMatrix.needsUpdate = true;
      if (caps.current.instanceColor) caps.current.instanceColor.needsUpdate = true;
    }
  }, [items]);

  return (
    <group>
      <instancedMesh ref={bodies} args={[undefined, undefined, items.length]}>
        <boxGeometry />
        <meshStandardMaterial color="#17191b" metalness={0.7} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, items.length]}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------------- Car driver + chase camera ---------------- */
const P = new THREE.Vector3();
const T = new THREE.Vector3();
const T2 = new THREE.Vector3();
const desired = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
const chase = new THREE.Vector3();
const chaseLook = new THREE.Vector3();
const side = new THREE.Vector3();
const overview = new THREE.Vector3();

function Driver({
  curve,
  raceRef,
  dot,
  center,
}: {
  curve: THREE.CatmullRomCurve3;
  raceRef: RefObject<RaceState>;
  dot: RefObject<SVGCircleElement | null>;
  center: THREE.Vector3;
}) {
  const car = useRef<THREE.Group>(null);
  const look = useRef(new THREE.Vector3().copy(center));
  const len = curve.getLength();

  useFrame((state, dtRaw) => {
    const r = raceRef.current;
    if (!r || !car.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const prev = r.u;
    r.u = THREE.MathUtils.damp(r.u, r.target, 2.6, dt);
    const v = (Math.abs(r.u - prev) * len) / Math.max(dt, 1e-3);
    r.speed = THREE.MathUtils.damp(r.speed, v * 9, 5, dt);

    const u = THREE.MathUtils.clamp(r.u, 0, 0.99999);
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T).setY(0).normalize();
    curve.getTangentAt(Math.min(u + 0.012, 0.99999), T2).setY(0).normalize();
    const turn = T.x * T2.z - T.z * T2.x;

    car.current.position.copy(P);
    car.current.rotation.set(0, Math.atan2(T.x, T.z), 0);
    car.current.rotateZ(THREE.MathUtils.clamp(turn * 3, -0.12, 0.12));

    if (dot.current) {
      dot.current.setAttribute("cx", P.x.toFixed(2));
      dot.current.setAttribute("cy", P.z.toFixed(2));
    }

    // camera: overview at the start, chase cam on the lap, pull back at the finish
    // portrait screens: the event card covers the lower half, so sit higher and tilt down
    // to keep the car in the upper part of the frame
    const portrait = state.size.width < state.size.height;
    chase.copy(P).addScaledVector(T, portrait ? -10 : -8);
    chase.y += portrait ? 5.5 : 3.0;
    side.set(-T.z, 0, T.x);
    chase.addScaledVector(side, turn * 18);
    chaseLook.copy(P).addScaledVector(T, portrait ? 3 : 5).setY(portrait ? -3.2 : 0.8);
    const intro = 1 - smoothstep(0.0, 0.08, r.p);
    const outro = smoothstep(0.93, 1.0, r.p);
    overview.set(center.x + 6, 62, center.z + 46);
    const k = Math.max(intro, outro * 0.85);
    desired.copy(chase).lerp(overview, k);
    lookTarget.copy(chaseLook).lerp(center, k);

    const a = 1 - Math.exp(-4.5 * dt);
    state.camera.position.lerp(desired, a);
    look.current.lerp(lookTarget, a);
    state.camera.lookAt(look.current);
  });

  return (
    <group ref={car}>
      <Car race={raceRef} />
      <Trail width={1.1} length={7} color={new THREE.Color("#7a1d26")} attenuation={(w) => w * w} decay={1.2}>
        <mesh position={[0, 0.3, -1.9]} visible={false}>
          <sphereGeometry args={[0.05]} />
        </mesh>
      </Trail>
    </group>
  );
}

function MinimapReporter({ curve, onMinimap, events }: { curve: THREE.CatmullRomCurve3; onMinimap: (m: MinimapData) => void; events: RaceEvent[] }) {
  useLayoutEffect(() => {
    const b = trackBounds(curve, 3);
    const pts = Array.from({ length: 120 }, (_, i) => curve.getPointAt(i / 120));
    const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join(" ") + " Z";
    const gates = events.map((ev, i) => {
      const p = curve.getPointAt(checkpointU(i, events.length));
      return { x: p.x, y: p.z, color: ev.color };
    });
    onMinimap({ d, viewBox: `${b.minX} ${b.minZ} ${b.maxX - b.minX} ${b.maxZ - b.minZ}`, gates });
  }, [curve, onMinimap, events]);
  return null;
}

export default function RaceScene({
  race,
  events,
  active,
  dot,
  onMinimap,
}: {
  race: RefObject<RaceState>;
  events: RaceEvent[];
  active: boolean;
  dot: RefObject<SVGCircleElement | null>;
  onMinimap: (m: MinimapData) => void;
}) {
  const curve = useMemo(() => makeCurve(), []);
  const center = useMemo(() => {
    const b = trackBounds(curve, 0);
    return new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
  }, [curve]);

  // Match the page background in either theme so the track melts into the page.
  const bg = useCssColor("--color-canvas", "#091026");

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ position: [center.x + 6, 62, center.z + 46], fov: 50, near: 0.1, far: 600 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 45, 150]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[20, 40, 10]} intensity={1.4} color="#e3eef2" />
      <hemisphereLight args={["#1e3a8a", bg, 0.6]} />

      <Stars radius={180} depth={60} count={2500} factor={5} saturation={0} fade speed={0.6} />
      <Grid
        position={[0, -0.01, 0]}
        args={[300, 300]}
        infiniteGrid
        cellSize={2}
        cellThickness={0.6}
        cellColor="#1c2125"
        sectionSize={10}
        sectionThickness={1}
        sectionColor="#0b3a4e"
        fadeDistance={160}
        fadeStrength={1.5}
      />

      <Track curve={curve} />
      <StartLine curve={curve} race={race} />
      {events.map((ev, i) => (
        <Gate key={ev.id} curve={curve} u={checkpointU(i, events.length)} ev={ev} index={i} />
      ))}
      <Towers curve={curve} />
      <Driver curve={curve} raceRef={race} dot={dot} center={center} />
      <MinimapReporter curve={curve} onMinimap={onMinimap} events={events} />

      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.35} luminanceThreshold={1} luminanceSmoothing={0.2} />
        <Vignette eskil={false} offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
