"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { journey } from "@/lib/voyage";
import { CITADEL, PAL, SHARED, col, glowTexture } from "./shared";

/**
 * The citadel: one monumental low-poly structure rising from the same ocean, between the second
 * and third zones of the route. An octagonal foundation, a three-tier keep crowned by a spire and
 * a crystal, eight domain towers in a ring (one per club domain, instanced) joined to the keep by
 * floating bridges. Illuminated seams trace every tier.
 *
 * Driven by the journey:
 * - emergence: it rises out of the water as the ship nears the Technology Citadel,
 * - illumination: its seams and tower crystals light up once the ship has arrived,
 * - interaction: hovering a domain in the Technology Citadel section lights that domain's tower;
 *   in the Council's Architecture view the chosen department lights its towers, the spire crown,
 *   the hall of the keep or the foundation (journey.lights).
 */

const TOWERS = 8;
const RING = 24;
const TIERS: [number, number, number, number][] = [
  // bottom radius, top radius, base y, height
  [15, 12, 2, 12],
  [10, 7.5, 14, 12],
  [6, 4, 26, 12],
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Octagon outline at radius r and height y (a seam). */
function octagon(r: number, y: number, sides = 8) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return pts;
}

function seamGeometry() {
  const segs: THREE.Vector3[] = [];
  const loop = (pts: THREE.Vector3[]) => pts.forEach((p, i) => segs.push(p, pts[(i + 1) % pts.length]));
  loop(octagon(30, 2.05));
  for (const [rb, rt, y, h] of TIERS) {
    loop(octagon(rb + 0.05, y + 0.05));
    loop(octagon(rt + 0.05, y + h + 0.02));
    // vertical light strips on alternate edges
    const lo = octagon(rb + 0.05, y + 0.05);
    const hi = octagon(rt + 0.05, y + h);
    for (let i = 0; i < 8; i += 2) segs.push(lo[i], hi[i]);
  }
  return new THREE.BufferGeometry().setFromPoints(segs);
}

function towerHeight(i: number) {
  return 15 + ((i * 5) % 3) * 4.5;
}

export default function CitadelEnvironment({ small }: { small: boolean }) {
  const root = useRef<THREE.Group>(null);
  const shafts = useRef<THREE.InstancedMesh>(null);
  const crystals = useRef<THREE.InstancedMesh>(null);
  const bridges = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const seamLines = useRef<THREE.LineSegments>(null);
  const glow = useRef({ lit: 0, rise: 0, focus: new Float32Array(TOWERS), crown: 0, keep: 0, base: 0 });
  const baseLines = useRef<THREE.LineLoop>(null);

  const seams = useMemo(() => seamGeometry(), []);
  const baseRing = useMemo(() => new THREE.BufferGeometry().setFromPoints(octagon(33.5, 0)), []);
  const seamMat = useMemo(() => new THREE.LineBasicMaterial({ color: PAL.electric, toneMapped: false, transparent: true }), []);
  const haloMat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color: col(PAL.electric), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    [],
  );
  const towerPos = useMemo(
    () =>
      Array.from({ length: TOWERS }, (_, i) => {
        const a = (i / TOWERS) * Math.PI * 2 - Math.PI / 2 + Math.PI / TOWERS;
        return { x: Math.cos(a) * RING, z: Math.sin(a) * RING, a, h: towerHeight(i) };
      }),
    [],
  );
  const base = useMemo(() => col(PAL.cobalt2).multiplyScalar(0.6), []);
  const lit = useMemo(() => col(PAL.electric), []);
  const hot = useMemo(() => col(PAL.ice2), []);
  const tmpC = useMemo(() => new THREE.Color(), []);
  const o = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    towerPos.forEach((t, i) => {
      o.position.set(t.x, 2 + t.h / 2, t.z);
      o.rotation.set(0, t.a, 0);
      o.scale.set(1, t.h, 1);
      o.updateMatrix();
      shafts.current?.setMatrixAt(i, o.matrix);
    });
    if (shafts.current) shafts.current.instanceMatrix.needsUpdate = true;
  }, [towerPos, o]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = glow.current;
    const f = journey.f;
    const t = SHARED.uTime.value;
    const m = SHARED.uMotion.value;
    // Rise as the ship approaches the Technology Citadel (destination 4, f = 3); lit once there.
    g.rise = smooth(1.5, 2.85, f);
    g.lit = THREE.MathUtils.damp(g.lit, smooth(2.6, 3.1, f), 3, dt);
    if (root.current) root.current.position.y = -62 * (1 - g.rise);
    const L = journey.council ? journey.lights : 0;
    g.crown = THREE.MathUtils.damp(g.crown, L & (1 << 8) ? 1 : 0, 4, dt);
    g.keep = THREE.MathUtils.damp(g.keep, L & (1 << 9) ? 1 : 0, 4, dt);
    g.base = THREE.MathUtils.damp(g.base, L & (1 << 10) ? 1 : 0, 4, dt);
    if (seamLines.current) {
      const sm = seamLines.current.material as THREE.LineBasicMaterial;
      sm.opacity = 0.18 + g.lit * 0.82;
      sm.color.copy(lit).lerp(hot, g.keep);
    }
    if (baseLines.current) (baseLines.current.material as THREE.LineBasicMaterial).opacity = g.base;

    for (let i = 0; i < TOWERS; i++) {
      const target = journey.domain === i || (journey.council && journey.lights & (1 << i)) ? 1 : 0;
      g.focus[i] = THREE.MathUtils.damp(g.focus[i], target, 6, dt);
      const tp = towerPos[i];
      const s = 1 + g.focus[i] * 0.5;
      const top = 2 + tp.h + 2.6 + Math.sin(t * 0.8 + i) * 0.35 * m;
      o.position.set(tp.x, top + g.focus[i] * 1.5, tp.z);
      o.rotation.set(0, t * 0.4 * m + i, 0);
      o.scale.set(s, s * 1.3, s);
      o.updateMatrix();
      crystals.current?.setMatrixAt(i, o.matrix);
      tmpC.copy(base).lerp(lit, g.lit).lerp(hot, g.focus[i]);
      crystals.current?.setColorAt(i, tmpC);

      // floating bridge from tower to keep, gently hovering
      const mx = tp.x * 0.62;
      const mz = tp.z * 0.62;
      o.position.set(mx, 10 + (i % 2) * 4 + Math.sin(t * 0.6 + i * 1.7) * 0.4 * m, mz);
      o.rotation.set(0, -tp.a, 0);
      o.scale.set(11, 0.35, 1.6);
      o.updateMatrix();
      bridges.current?.setMatrixAt(i, o.matrix);
    }
    if (crystals.current) {
      crystals.current.instanceMatrix.needsUpdate = true;
      if (crystals.current.instanceColor) crystals.current.instanceColor.needsUpdate = true;
    }
    if (bridges.current) bridges.current.instanceMatrix.needsUpdate = true;
    if (crown.current) {
      crown.current.rotation.y = t * 0.3 * m;
      crown.current.scale.setScalar(1 + g.crown * 0.8);
      crown.current.position.y = 62 + Math.sin(t * 0.7) * 0.6 * m;
    }
    if (halo.current) {
      (halo.current.material as THREE.SpriteMaterial).opacity = 0.25 + g.lit * 0.55 + g.crown * 0.2;
      halo.current.scale.setScalar(16 + g.crown * 14);
      halo.current.position.y = crown.current?.position.y ?? 62;
    }
  });

  return (
    <group ref={root} position={[CITADEL.x, -62, CITADEL.z]}>
      {/* foundation */}
      <mesh position-y={-1.5}>
        <cylinderGeometry args={[30, 33, 7, 8, 1]} />
        <meshStandardMaterial color={PAL.navy} flatShading roughness={0.75} metalness={0.15} />
      </mesh>
      {/* keep tiers */}
      {TIERS.map(([rb, rt, y, h], i) => (
        <mesh key={i} position-y={y + h / 2}>
          <cylinderGeometry args={[rt, rb, h, 8, 1]} />
          <meshStandardMaterial color={i % 2 ? PAL.cobalt2 : PAL.cobalt} flatShading roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      {/* spire */}
      <mesh position-y={38 + 11}>
        <coneGeometry args={[3.6, 22, 6, 1]} />
        <meshStandardMaterial color={PAL.cobalt2} flatShading roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh ref={crown} position-y={62}>
        <octahedronGeometry args={[2.2, 0]} />
        <meshBasicMaterial color={PAL.ice} toneMapped={false} />
      </mesh>
      <sprite ref={halo} material={haloMat} scale={[16, 16, 1]} position-y={62} />
      <lineSegments ref={seamLines} geometry={seams} material={seamMat} />
      {/* the harbour ring at the foot of the citadel, lit for the members */}
      <lineLoop ref={baseLines} position-y={2.4} geometry={baseRing}>
        <lineBasicMaterial color={PAL.ice2} transparent opacity={0} toneMapped={false} />
      </lineLoop>
      {/* domain towers, their crystals and bridges */}
      <instancedMesh ref={shafts} args={[undefined, undefined, TOWERS]} frustumCulled={false}>
        <cylinderGeometry args={[1.7, 2.3, 1, 6, 1]} />
        <meshStandardMaterial color={PAL.cobalt} flatShading roughness={0.5} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={crystals} args={[undefined, undefined, TOWERS]} frustumCulled={false}>
        <octahedronGeometry args={[1.5, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {!small && (
        <instancedMesh ref={bridges} args={[undefined, undefined, TOWERS]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={PAL.slate} flatShading roughness={0.6} emissive={PAL.cobalt} emissiveIntensity={0.25} />
        </instancedMesh>
      )}
    </group>
  );
}
