"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { STOP_T } from "@/lib/route";
import { journey } from "@/lib/voyage";
import { ISLANDS, PAL, SHARED, col, glowTexture } from "./shared";

/**
 * One island per destination, at a fixed place beside the route. Every island shares the same
 * parts (a faceted rock, a lit pier ring and a beacon) and carries one small landmark that says
 * what the destination is: a signal mast, a chart buoy, a harbour town, the citadel gate, race
 * checkpoint arches, a museum pavilion, a star crystal, a council crown and a lighthouse.
 *
 * Island activation: each beacon is dim while far ahead, pulses as the ship approaches and stays
 * lit once reached, read from the ship's position on the route every frame.
 */

const STRUCT = { color: PAL.cobalt, flatShading: true, roughness: 0.55, metalness: 0.25 } as const;

function Mast() {
  const rings = useRef<THREE.Group>(null);
  useFrame(() => {
    if (rings.current) rings.current.rotation.y = SHARED.uTime.value * 0.8 * SHARED.uMotion.value;
  });
  return (
    <group>
      <mesh position-y={5}>
        <cylinderGeometry args={[0.12, 0.3, 9, 5]} />
        <meshStandardMaterial {...STRUCT} color={PAL.muted} />
      </mesh>
      <group ref={rings} position-y={6.5}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[1.4, 0.06, 4, 16]} />
          <meshBasicMaterial color={PAL.electric} toneMapped={false} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-y={1.4}>
          <torusGeometry args={[0.9, 0.05, 4, 16]} />
          <meshBasicMaterial color={PAL.ice} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function Buoy() {
  return (
    <group>
      <mesh position-y={1.8}>
        <coneGeometry args={[1.3, 3.6, 5]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt2} />
      </mesh>
      <mesh position-y={4.2}>
        <cylinderGeometry args={[0.08, 0.08, 1.6, 4]} />
        <meshStandardMaterial {...STRUCT} color={PAL.muted} />
      </mesh>
    </group>
  );
}

function Town() {
  const blocks: [number, number, number, number][] = [
    [-2.2, -1, 1.6, 2.2],
    [-0.4, -1.8, 1.4, 3.4],
    [1.5, -0.6, 1.7, 2.6],
    [0.2, 1.2, 1.3, 1.8],
    [-1.8, 1.4, 1.2, 1.4],
  ];
  return (
    <group>
      {blocks.map(([x, z, w, h], i) => (
        <mesh key={i} position={[x, 0.6 + h / 2, z]}>
          <boxGeometry args={[w, h, w]} />
          <meshStandardMaterial {...STRUCT} color={i % 2 ? PAL.cobalt2 : PAL.cobalt} emissive={PAL.electric} emissiveIntensity={0.08} />
        </mesh>
      ))}
      {/* pier out to the route */}
      <mesh position={[0, 0.35, 4.6]}>
        <boxGeometry args={[1.1, 0.25, 5.5]} />
        <meshStandardMaterial {...STRUCT} color={PAL.slate} />
      </mesh>
    </group>
  );
}

function Gate() {
  return (
    <group>
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, 4.5, 0]}>
          <cylinderGeometry args={[0.55, 0.85, 9, 4]} />
          <meshStandardMaterial {...STRUCT} />
        </mesh>
      ))}
      <mesh position-y={9.3}>
        <boxGeometry args={[6.4, 0.6, 1.2]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt2} />
      </mesh>
      <mesh position-y={9.7}>
        <boxGeometry args={[5.2, 0.08, 1.25]} />
        <meshBasicMaterial color={PAL.electric} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Arches() {
  return (
    <group>
      {[-3, 0, 3].map((x, i) => (
        <mesh key={x} position={[x, 0.4, 0]} rotation-y={Math.PI / 2}>
          <torusGeometry args={[2.4 - i * 0.2, 0.12, 4, 14, Math.PI]} />
          <meshBasicMaterial color={i === 1 ? PAL.ice : PAL.electric} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Pavilion() {
  return (
    <group>
      {[-1.8, 0, 1.8].flatMap((x) =>
        [-1.2, 1.2].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 2.2, z]}>
            <cylinderGeometry args={[0.16, 0.2, 3.6, 5]} />
            <meshStandardMaterial {...STRUCT} color={PAL.muted} />
          </mesh>
        )),
      )}
      <mesh position-y={4.25}>
        <boxGeometry args={[5, 0.5, 3.4]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt2} />
      </mesh>
      {/* the exhibit: a holographic panel */}
      <mesh position-y={2.3}>
        <planeGeometry args={[2.4, 1.6]} />
        <meshBasicMaterial color={PAL.electric} toneMapped={false} transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function StarCrystal() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = SHARED.uTime.value * 0.5 * SHARED.uMotion.value;
  });
  return (
    <group>
      <mesh position-y={1.2}>
        <cylinderGeometry args={[1.4, 1.8, 1.6, 6]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt2} />
      </mesh>
      <mesh ref={ref} position-y={4.4}>
        <icosahedronGeometry args={[1.7, 0]} />
        <meshStandardMaterial color={PAL.ice2} emissive={PAL.ice} emissiveIntensity={0.55} flatShading roughness={0.2} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Crown() {
  return (
    <group>
      {[
        [3.4, 2.8, 0, 2.6],
        [2.4, 1.8, 2.6, 2.4],
        [1.4, 1, 5, 2.2],
      ].map(([rb, rt, y, h], i) => (
        <mesh key={i} position-y={y + h / 2 + 0.4}>
          <cylinderGeometry args={[rt, rb, h, 8]} />
          <meshStandardMaterial {...STRUCT} color={i % 2 ? PAL.cobalt2 : PAL.cobalt} />
        </mesh>
      ))}
      <mesh position-y={9.6}>
        <coneGeometry args={[0.9, 3.6, 6]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt2} />
      </mesh>
    </group>
  );
}

function Lighthouse() {
  const beam = useRef<THREE.Group>(null);
  useFrame(() => {
    if (beam.current) beam.current.rotation.y = SHARED.uTime.value * 0.9 * SHARED.uMotion.value;
  });
  return (
    <group>
      <mesh position-y={4.2}>
        <cylinderGeometry args={[0.7, 1.4, 8, 6]} />
        <meshStandardMaterial {...STRUCT} color={PAL.ice} />
      </mesh>
      <mesh position-y={8.6}>
        <cylinderGeometry args={[0.9, 0.9, 1, 6]} />
        <meshStandardMaterial {...STRUCT} color={PAL.cobalt} />
      </mesh>
      <group ref={beam} position-y={8.6}>
        <mesh position-x={9} rotation-z={Math.PI / 2}>
          <coneGeometry args={[2.2, 18, 12, 1, true]} />
          <meshBasicMaterial color={PAL.ice} transparent opacity={0.08} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

const LANDMARKS: (() => ReactNode)[] = [
  () => <Mast />,
  () => <Buoy />,
  () => <Town />,
  () => <Gate />,
  () => <Arches />,
  () => <Pavilion />,
  () => <StarCrystal />,
  () => <Crown />,
  () => <Lighthouse />,
];
/** Where each landmark's beacon sits. */
const BEACON_Y = [9, 5.6, 4.4, 10.6, 3.4, 5.4, 7.2, 12, 9.4];

function Island({ index }: { index: number }) {
  const isl = ISLANDS[index];
  const beacon = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const pier = useRef<THREE.LineBasicMaterial>(null);
  const state = useRef(0);
  const haloMat = useMemo(
    () => new THREE.SpriteMaterial({ map: glowTexture(), color: col(PAL.electric), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    [],
  );
  const ring = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 6.2, 0.12, Math.sin(a) * 6.2));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  const dim = useMemo(() => col(PAL.slate), []);
  const on = useMemo(() => col(PAL.ice2), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    // 0 far ahead … 1 reached. "Near" is the last 6% of the route before it.
    const d = STOP_T[index] - journey.t;
    const target = d <= 0.002 ? 1 : d < 0.06 ? 0.45 + 0.4 * (1 - d / 0.06) : 0.12;
    state.current = THREE.MathUtils.damp(state.current, target, 3, dt);
    const s = state.current;
    const t = SHARED.uTime.value;
    const near = s > 0.4 && s < 0.95 ? 0.5 + 0.5 * Math.sin(t * 4) : 1;
    if (beacon.current) (beacon.current.material as THREE.MeshBasicMaterial).color.copy(dim).lerp(on, s);
    if (halo.current) {
      (halo.current.material as THREE.SpriteMaterial).opacity = s * 0.85 * (SHARED.uMotion.value ? near : 1);
      halo.current.scale.setScalar(5 + s * 5);
    }
    if (pier.current) pier.current.opacity = 0.15 + s * 0.7;
  });

  return (
    <group position={[isl.x, 0, isl.z]} rotation-y={isl.yaw}>
      {/* faceted rock */}
      <mesh position-y={-1.1} scale={[1, 0.38, 1]}>
        <dodecahedronGeometry args={[5.4, 0]} />
        <meshStandardMaterial color={PAL.slate} flatShading roughness={0.9} />
      </mesh>
      <lineLoop geometry={ring}>
        <lineBasicMaterial ref={pier} color={PAL.electric} transparent toneMapped={false} />
      </lineLoop>
      {LANDMARKS[index]?.()}
      <mesh ref={beacon} position-y={BEACON_Y[index]}>
        <octahedronGeometry args={[0.35, 0]} />
        <meshBasicMaterial color={PAL.slate} toneMapped={false} />
      </mesh>
      <sprite ref={halo} material={haloMat} position-y={BEACON_Y[index]} />
    </group>
  );
}

export default function DigitalIslands() {
  return (
    <>
      {ISLANDS.map((isl) => (
        <Island key={isl.index} index={isl.index} />
      ))}
    </>
  );
}
