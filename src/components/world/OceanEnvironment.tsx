"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PAL, SHARED, col, live, rng } from "./shared";

/**
 * The open ocean: the one environment that stays for the whole journey.
 * - a sky dome: night zenith, a cobalt horizon, a band of lavender mist where sea meets sky,
 *   faint stars and a pale moon (its light gives the water a moon path),
 * - the sea: a single shader plane with layered moving swells, fresnel sky reflection, the moon
 *   glint and a faint data grid (the "digital" in digital ocean) that fades into the distance,
 * - drifting data motes just above the water around the ship,
 * - a ring of distant faceted spires on the horizon (instanced), half lost in the mist.
 * Colours are the site's palette tokens, converted to linear for the shaders.
 */

export const FOG_NEAR = 70;
export const FOG_FAR = 420;
export const HORIZON = PAL.navy;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vDir = w.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_Position.z = gl_Position.w; // always at the far plane
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uMist; uniform vec3 uMoonCol; uniform vec3 uMoon;
  uniform float uTime; uniform float uReveal;
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.55, h), 0.8));
    // lavender mist hugging the horizon
    c = mix(c, uMist, exp(-h * 26.0) * 0.38);
    // stars: one in some cells of a grid on the sphere, twinkling slowly
    vec3 g = d * 160.0; vec3 id = floor(g); vec3 f = fract(g) - 0.5;
    float r = hash(id);
    float star = step(0.985, r) * smoothstep(0.08, 0.0, length(f)) * smoothstep(0.08, 0.35, h);
    star *= 0.55 + 0.45 * sin(uTime * (0.6 + r * 1.4) + r * 40.0);
    c += uMoonCol * star * 0.55;
    // the moon: a pale disc with a wide soft halo
    float m = dot(d, uMoon);
    c += uMoonCol * (smoothstep(0.9993, 0.9996, m) * 0.9 + pow(max(m, 0.0), 90.0) * 0.14 + pow(max(m, 0.0), 8.0) * 0.03);
    c *= mix(0.25, 1.0, uReveal);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: col(PAL.night).multiplyScalar(0.55) },
          uHorizon: { value: col(HORIZON) },
          uMist: { value: col(PAL.lavender).multiplyScalar(0.4) },
          uMoonCol: { value: col(PAL.ice2) },
          uMoon: SHARED.uMoon,
          uTime: SHARED.uTime,
          uReveal: SHARED.uReveal,
        },
      }),
    [],
  );
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => ref.current?.position.copy(camera.position));
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[500, 32, 16]} />
    </mesh>
  );
}

const WATER_VERT = /* glsl */ `
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const WATER_FRAG = /* glsl */ `
  uniform float uTime; uniform float uReveal; uniform float uMotion;
  uniform vec3 uDeep; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uGlint; uniform vec3 uGrid; uniform vec3 uMoon;
  uniform vec3 uShip; uniform float uSignal;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  // Layered swells: a few directional waves plus a noise chop, all slow.
  float height(vec2 p, float t) {
    float h = 0.0;
    h += sin(dot(p, vec2(0.12, 0.05)) + t * 0.9) * 0.55;
    h += sin(dot(p, vec2(-0.07, 0.16)) + t * 1.15) * 0.4;
    h += sin(dot(p, vec2(0.31, -0.22)) + t * 1.7) * 0.18;
    h += sin(dot(p, vec2(-0.45, -0.38)) + t * 2.3) * 0.08;
    return h;
  }

  void main() {
    vec2 p = vWorld.xz;
    float t = uTime * uMotion;
    float e = 0.35;
    float hx = height(p + vec2(e, 0.0), t) - height(p - vec2(e, 0.0), t);
    float hz = height(p + vec2(0.0, e), t) - height(p - vec2(0.0, e), t);
    vec3 n = normalize(vec3(-hx, 2.0 * e * 3.2, -hz));

    vec3 V = normalize(cameraPosition - vWorld);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    vec3 R = reflect(-V, n);
    vec3 sky = mix(uHorizon, uZenith, smoothstep(0.0, 0.5, R.y));
    vec3 c = mix(uDeep, sky, fres * 0.85);

    // moon path: a long glittering glint towards the moon
    float spec = pow(max(dot(R, uMoon), 0.0), 220.0);
    float sparkle = pow(max(dot(R, uMoon), 0.0), 34.0) * 0.12;
    c += uGlint * (spec * 2.2 + sparkle);

    // digital grid on the water, crisp near the camera and gone in the distance
    vec2 gp = p / 9.0;
    vec2 gw = abs(fract(gp - 0.5) - 0.5) / fwidth(gp);
    float line = 1.0 - min(min(gw.x, gw.y), 1.0);
    float dist = length(cameraPosition.xz - p);
    c += uGrid * line * 0.05 * smoothstep(160.0, 20.0, dist);

    // the Awakening signal: a ring that sweeps out from the ship across the sea
    float rd = length(p - uShip.xz);
    float ring = exp(-pow((rd - uSignal * 220.0) / 2.2, 2.0)) * (1.0 - uSignal);
    c += uGrid * ring * 1.6;

    c *= mix(0.12, 1.0, uReveal);
    gl_FragColor = vec4(c, 1.0);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

function Water() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        fog: true,
        uniforms: {
          ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
          uTime: SHARED.uTime,
          uReveal: SHARED.uReveal,
          uMotion: SHARED.uMotion,
          uMoon: SHARED.uMoon,
          uDeep: { value: col(PAL.night).multiplyScalar(0.6) },
          uHorizon: { value: col(HORIZON) },
          uZenith: { value: col(PAL.night).multiplyScalar(0.5) },
          uGlint: { value: col(PAL.ice) },
          uGrid: { value: col(PAL.electric) },
          uShip: { value: live.ship },
          uSignal: SHARED.uSignal,
        },
      }),
    [],
  );
  const ref = useRef<THREE.Mesh>(null);
  // The sea follows the camera in steps (so the grid stays put and nothing swims).
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    m.position.x = Math.round(camera.position.x / 9) * 9;
    m.position.z = Math.round(camera.position.z / 9) * 9;
  });
  return (
    <mesh ref={ref} material={mat} rotation-x={-Math.PI / 2} renderOrder={-5}>
      <planeGeometry args={[1200, 1200, 1, 1]} />
    </mesh>
  );
}

const MOTE_VERT = /* glsl */ `
  uniform float uTime; uniform float uPixel; uniform vec3 uCenter; uniform float uReveal;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    // Wrap each mote into a 140 × 140 box around the camera, so the field never runs out.
    vec3 p = position;
    p.x = mod(p.x - uCenter.x + 70.0, 140.0) - 70.0 + uCenter.x;
    p.z = mod(p.z - uCenter.z + 70.0, 140.0) - 70.0 + uCenter.z;
    p.y += sin(uTime * 0.5 + aSeed * 30.0) * 0.6;
    p.x += sin(uTime * 0.21 + aSeed * 11.0) * 1.2;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.2 + aSeed * 2.4) * uPixel * (60.0 / -mv.z);
    vAlpha = (0.35 + 0.65 * fract(aSeed * 7.3)) * smoothstep(140.0, 30.0, -mv.z) * uReveal;
  }
`;
const MOTE_FRAG = /* glsl */ `
  uniform vec3 uColor; varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(uColor * a, a);
    #include <colorspace_fragment>
  }
`;

function Motes({ count, pixel }: { count: number; pixel: number }) {
  const { geo, mat } = useMemo(() => {
    const r = rng(7);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 140;
      pos[i * 3 + 1] = 1 + r() * 14;
      pos[i * 3 + 2] = (r() - 0.5) * 140;
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: SHARED.uTime,
        uReveal: SHARED.uReveal,
        uPixel: { value: pixel },
        uCenter: { value: new THREE.Vector3() },
        uColor: { value: col(PAL.ice) },
      },
    });
    return { geo: g, mat: m };
  }, [count, pixel]);
  useFrame(({ camera }) => mat.uniforms.uCenter.value.copy(camera.position));
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** Distant faceted spires on the horizon: one instanced mesh, plus their lit tips. */
/**
 * Distant structures on the horizon. The ring travels with the camera (like the sky), so they
 * always stay far away: a skyline to sail towards, never a random object looming over the text.
 */
function DistantSpires({ count }: { count: number }) {
  const ring = useRef<THREE.Group>(null);
  useFrame(({ camera }) => ring.current?.position.set(camera.position.x, 0, camera.position.z));
  const body = useRef<THREE.InstancedMesh>(null);
  const tips = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const r = rng(42);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.2;
      const d = 370 + r() * 40;
      const h = 26 + r() * 46;
      const w = 5 + r() * 5;
      o.position.set(Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d);
      o.rotation.set(0, r() * Math.PI, 0);
      o.scale.set(w, h, w);
      o.updateMatrix();
      body.current?.setMatrixAt(i, o.matrix);
      o.position.y = h - 4 + 0.6;
      o.scale.set(1.2, 1.2, 1.2);
      o.updateMatrix();
      tips.current?.setMatrixAt(i, o.matrix);
    }
    if (body.current) body.current.instanceMatrix.needsUpdate = true;
    if (tips.current) tips.current.instanceMatrix.needsUpdate = true;
  }, [count]);
  return (
    <group ref={ring}>
      <instancedMesh ref={body} args={[undefined, undefined, count]} frustumCulled={false}>
        <coneGeometry args={[0.5, 1, 5, 1]} />
        <meshBasicMaterial color={PAL.night} fog={false} />
      </instancedMesh>
      <instancedMesh ref={tips} args={[undefined, undefined, count]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={PAL.electric} toneMapped={false} fog={false} />
      </instancedMesh>
    </group>
  );
}

export default function OceanEnvironment({ small, pixel }: { small: boolean; pixel: number }) {
  return (
    <>
      <Sky />
      <Water />
      <Motes count={small ? 160 : 520} pixel={pixel} />
      {!small && <DistantSpires count={16} />}
    </>
  );
}
