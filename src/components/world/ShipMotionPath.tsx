"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { ROUTE_LENGTH, routePoints, toWorld, WORLD_SCALE } from "@/lib/route";
import { FOG_FAR, FOG_NEAR } from "./OceanEnvironment";
import { PAL, SHARED, col, live } from "./shared";

/**
 * The route drawn on the sea as a network pathway: one ribbon that follows the same SVG path the
 * ship sails. Ahead of the ship it is a faint dashed lane; behind it, the sailed part glows solid
 * with data pulses running along it. One mesh, one shader.
 */

const VERT = /* glsl */ `
  attribute float aT; attribute float aSide;
  varying float vT; varying float vSide; varying float vDepth;
  void main() {
    vT = aT; vSide = aSide;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = /* glsl */ `
  uniform float uTime; uniform float uShip; uniform float uLen; uniform float uReveal; uniform float uMotion;
  uniform vec3 uColor; uniform vec3 uHot; uniform float uFogNear; uniform float uFogFar;
  varying float vT; varying float vSide; varying float vDepth;
  void main() {
    float edge = 1.0 - vSide * vSide;
    float s = vT * uLen;                          // distance along the route, world units
    float behind = smoothstep(uShip + 0.002, uShip - 0.002, vT);
    float dash = step(0.55, fract(s / 4.0 - uTime * 0.25 * uMotion));
    float ahead = 0.2 * dash * edge;
    float pulse = exp(-pow(fract(s / 60.0 - uTime * 0.35 * uMotion) - 0.5, 2.0) / 0.0015);
    float sailed = (0.38 + pulse * 0.9) * edge;
    float a = mix(ahead, sailed, behind);
    // brightest right around the ship
    float near = exp(-pow((vT - uShip) * uLen / 14.0, 2.0));
    vec3 c = mix(uColor, uHot, near * 0.7 + pulse * behind * 0.4);
    a += near * 0.35 * edge;
    a *= (1.0 - smoothstep(uFogNear, uFogFar, vDepth)) * uReveal;
    gl_FragColor = vec4(c * a, a);
    #include <colorspace_fragment>
  }
`;

export default function ShipMotionPath() {
  const { geo, mat } = useMemo(() => {
    const N = 1400;
    const W = 1.3;
    const pts = routePoints(N);
    const pos = new Float32Array(N * 2 * 3);
    const at = new Float32Array(N * 2);
    const side = new Float32Array(N * 2);
    pts.forEach((p, i) => {
      const [x, z] = toWorld(p.x, p.y);
      const rx = -Math.sin(p.angle) * W;
      const rz = Math.cos(p.angle) * W;
      pos.set([x - rx, 0.1, z - rz, x + rx, 0.1, z + rz], i * 6);
      at[i * 2] = at[i * 2 + 1] = i / (N - 1);
      side[i * 2] = -1;
      side[i * 2 + 1] = 1;
    });
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aT", new THREE.BufferAttribute(at, 1));
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: SHARED.uTime,
        uReveal: SHARED.uReveal,
        uMotion: SHARED.uMotion,
        uShip: { value: 0 },
        uLen: { value: ROUTE_LENGTH * WORLD_SCALE },
        uColor: { value: col(PAL.electric) },
        uHot: { value: col(PAL.ice2) },
        uFogNear: { value: FOG_NEAR * 0.6 },
        uFogFar: { value: FOG_FAR * 0.7 },
      },
    });
    return { geo: g, mat: m };
  }, []);

  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = mesh.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uShip.value = live.t;
  });

  return <mesh ref={mesh} geometry={geo} material={mat} renderOrder={1} frustumCulled={false} />;
}
