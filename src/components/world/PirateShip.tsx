"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { journey } from "@/lib/voyage";
import { PAL, SHARED, col, live } from "./shared";

/**
 * The one ship of the Digital Odyssey: a low-poly pirate ship in the brand palette (cobalt hull,
 * ice sails, an electric seam along the deck and two lanterns), modelled facing +x with the
 * waterline at y = 0. The world places it on the route every frame; here it only bobs, rolls with
 * the swell, leans into turns and leaves a wake that grows with speed.
 */

/** Hull cross-sections from stern to bow: [x, half-width at deck, deck height, keel depth]. */
const SECTIONS: [number, number, number, number][] = [
  [-3.6, 1.15, 1.55, -0.55],
  [-2.2, 1.35, 1.2, -0.95],
  [0.2, 1.4, 1.05, -1.05],
  [2.2, 1.1, 1.15, -0.85],
  [3.5, 0.45, 1.45, -0.45],
  [4.3, 0.04, 1.75, 0.15],
];

function hullGeometry() {
  const pos: number[] = [];
  // Each section: deck-left, waterline-left, keel, waterline-right, deck-right.
  const ring = SECTIONS.map(([x, w, top, keel]) => [
    [x, top, -w],
    [x, 0.05, -w * 0.92],
    [x, keel, 0],
    [x, 0.05, w * 0.92],
    [x, top, w],
  ]);
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let s = 0; s < ring.length - 1; s++) {
    const A = ring[s];
    const B = ring[s + 1];
    for (let k = 0; k < 4; k++) quad(A[k], A[k + 1], B[k + 1], B[k]);
  }
  // Transom (flat stern).
  const T = ring[0];
  pos.push(...T[0], ...T[2], ...T[1], ...T[0], ...T[4], ...T[2], ...T[4], ...T[3], ...T[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function deckGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(SECTIONS[0][0], -SECTIONS[0][1]);
  for (const [x, w] of SECTIONS) shape.lineTo(x, -w);
  for (let i = SECTIONS.length - 1; i >= 0; i--) shape.lineTo(SECTIONS[i][0], SECTIONS[i][1]);
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Deck rail seam as a line along both gunwales. */
function seamGeometry() {
  const pts: THREE.Vector3[] = [];
  for (const [x, w, top] of SECTIONS) pts.push(new THREE.Vector3(x, top + 0.02, -w));
  for (let i = SECTIONS.length - 1; i >= 0; i--) {
    const [x, w, top] = SECTIONS[i];
    pts.push(new THREE.Vector3(x, top + 0.02, w));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

/** A square sail, bellied forward. */
function sailGeometry(w: number, h: number, belly: number) {
  const g = new THREE.PlaneGeometry(w, h, 6, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w; // -0.5…0.5 across
    const v = p.getY(i) / h; // -0.5…0.5 up
    p.setZ(i, belly * (1 - 4 * u * u) * (1 - 2.2 * v * v));
  }
  g.computeVertexNormals();
  // the sail spans the ship's width (z) and faces forward (+x)
  g.rotateY(Math.PI / 2);
  return g;
}

const WAKE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const WAKE_FRAG = /* glsl */ `
  uniform float uTime; uniform float uSpeed; uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    // vUv.x: 0 at the stern → 1 far behind; vUv.y: across.
    float along = 1.0 - vUv.x;
    float across = abs(vUv.y - 0.5) * 2.0;
    float spread = 0.08 + along * 0.85;
    float arms = exp(-pow((across - spread) / (0.05 + along * 0.08), 2.0));
    float trail = exp(-pow(across / (0.06 + along * 0.25), 2.0)) * 0.5;
    float foam = 0.6 + 0.4 * sin(along * 60.0 - uTime * 6.0 + across * 8.0);
    float a = (arms + trail) * foam * (1.0 - along) * (0.15 + uSpeed * 0.85);
    gl_FragColor = vec4(uColor * a, a);
    #include <colorspace_fragment>
  }
`;

export default function PirateShip() {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const flag = useRef<THREE.Mesh>(null);
  const yawPrev = useRef(0);
  const lean = useRef(0);

  const geo = useMemo(
    () => ({
      hull: hullGeometry(),
      deck: deckGeometry(),
      seam: seamGeometry(),
      sailMain: sailGeometry(2.9, 2.3, 0.45),
      sailTop: sailGeometry(2.3, 1.6, 0.35),
      sailFore: sailGeometry(2.4, 1.9, 0.4),
    }),
    [],
  );
  const wake = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WAKE_VERT,
        fragmentShader: WAKE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: SHARED.uTime, uSpeed: { value: 0 }, uColor: { value: col(PAL.ice).multiplyScalar(0.55) } },
      }),
    [],
  );
  const wakeMesh = useRef<THREE.Mesh>(null);
  const seamMat = useMemo(() => new THREE.LineBasicMaterial({ color: PAL.electric, toneMapped: false }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = root.current;
    const b = body.current;
    if (!g || !b) return;
    const t = SHARED.uTime.value;
    const m = SHARED.uMotion.value;
    g.position.copy(live.ship);
    g.rotation.y = live.yaw;
    // Lean into turns: roll against the change of heading.
    let dy = live.yaw - yawPrev.current;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    yawPrev.current = live.yaw;
    lean.current = THREE.MathUtils.damp(lean.current, THREE.MathUtils.clamp((dy / Math.max(dt, 1e-3)) * 0.35, -0.22, 0.22), 3, dt);
    b.position.y = Math.sin(t * 1.3) * 0.12 * m;
    b.rotation.x = (Math.sin(t * 0.9) * 0.035 + lean.current) * (m ? 1 : 0);
    b.rotation.z = Math.sin(t * 0.7 + 1.2) * 0.025 * m;
    if (flag.current) flag.current.rotation.y = Math.sin(t * 3.1) * 0.25 * m;
    const w = wakeMesh.current?.material as THREE.ShaderMaterial | undefined;
    if (w) w.uniforms.uSpeed.value = THREE.MathUtils.damp(w.uniforms.uSpeed.value, journey.speed, 2, dt);
  });

  return (
    <group ref={root}>
      {/* wake on the water, behind the stern */}
      <mesh ref={wakeMesh} material={wake} position={[-3.6 - 11, 0.06, 0]} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[22, 9]} />
      </mesh>
      <group ref={body}>
        <mesh geometry={geo.hull}>
          <meshStandardMaterial color={PAL.navy} flatShading roughness={0.55} metalness={0.25} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geo.deck} position-y={1.1}>
          <meshStandardMaterial color={PAL.cobalt} flatShading roughness={0.8} />
        </mesh>
        <lineLoop geometry={geo.seam} material={seamMat} />
        {/* stern castle */}
        <mesh position={[-2.7, 1.75, 0]}>
          <boxGeometry args={[1.6, 0.9, 2.2]} />
          <meshStandardMaterial color={PAL.cobalt2} flatShading roughness={0.6} />
        </mesh>
        {/* masts and bowsprit */}
        <mesh position={[0.4, 4.4, 0]}>
          <cylinderGeometry args={[0.07, 0.11, 6.8, 6]} />
          <meshStandardMaterial color={PAL.muted} roughness={0.6} />
        </mesh>
        <mesh position={[2.5, 3.6, 0]}>
          <cylinderGeometry args={[0.06, 0.09, 5, 6]} />
          <meshStandardMaterial color={PAL.muted} roughness={0.6} />
        </mesh>
        <mesh position={[5.0, 2.05, 0]} rotation-z={-1.2}>
          <cylinderGeometry args={[0.04, 0.06, 2.2, 5]} />
          <meshStandardMaterial color={PAL.muted} roughness={0.6} />
        </mesh>
        {/* sails */}
        <mesh geometry={geo.sailMain} position={[0.5, 3.6, 0]}>
          <meshStandardMaterial color={PAL.ice2} emissive={PAL.ice} emissiveIntensity={0.18} roughness={0.9} side={THREE.DoubleSide} flatShading />
        </mesh>
        <mesh geometry={geo.sailTop} position={[0.5, 5.9, 0]}>
          <meshStandardMaterial color={PAL.ice2} emissive={PAL.ice} emissiveIntensity={0.18} roughness={0.9} side={THREE.DoubleSide} flatShading />
        </mesh>
        <mesh geometry={geo.sailFore} position={[2.6, 3.3, 0]}>
          <meshStandardMaterial color={PAL.ice2} emissive={PAL.ice} emissiveIntensity={0.18} roughness={0.9} side={THREE.DoubleSide} flatShading />
        </mesh>
        {/* pennant */}
        <mesh ref={flag} position={[0.4, 7.95, 0]}>
          <boxGeometry args={[0.05, 0.5, 1.1]} />
          <meshBasicMaterial color={PAL.electric} toneMapped={false} />
        </mesh>
        {/* lanterns */}
        <mesh position={[-3.5, 2.45, 0]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshBasicMaterial color={PAL.ice} toneMapped={false} />
        </mesh>
        <mesh position={[4.1, 1.95, 0]}>
          <octahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color={PAL.ice} toneMapped={false} />
        </mesh>
        <pointLight position={[-3.5, 2.6, 0]} color={PAL.ice} intensity={6} distance={9} decay={2} />
      </group>
    </group>
  );
}
