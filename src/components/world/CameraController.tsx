"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { STOPS, journey } from "@/lib/voyage";
import { CITADEL, ISLANDS, live, worldAt } from "./shared";

/**
 * The camera follows the ship like a film crew on a chase boat: behind and above it, looking a
 * little ahead, with a slow lag so the S-bends of the route turn the whole world around the
 * reader. A lens shift (not a rotation) keeps the ship on the side of the screen its section
 * leaves free, so the ship never sits under the text; on phones it rides low in the middle.
 *
 * It also places the ship (live.ship / live.yaw) from journey.t, including its entrance during
 * the Awakening, so the ship and the camera can never drift apart. Runs before everything else.
 *
 * In the Council's Architecture view the camera leaves the ship and glides around the citadel to
 * whichever part of the building the chosen department lives in (one smooth blend, same rig).
 */

/** Where each domain tower stands around the keep (matches CitadelEnvironment). */
const towerAngle = (i: number) => (i / 8) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8;
/** The side of the citadel facing the Council's mooring, where the tour starts. */
const COUNCIL = ISLANDS[STOPS.findIndex((s) => s.id === "team")];
const HOME = Math.atan2(COUNCIL.z - CITADEL.z, COUNCIL.x - CITADEL.x);

/** Camera angle, distance, height and look height for a set of lit citadel parts. */
function councilShot(lights: number) {
  if (lights & (1 << 8)) return { a: HOME, r: 78, h: 50, y: 50 };
  if (lights & (1 << 9)) return { a: HOME + 0.5, r: 84, h: 30, y: 18 };
  if (lights & (1 << 10)) return { a: HOME - 0.4, r: 86, h: 16, y: 4 };
  if (lights & 0xff) {
    let x = 0;
    let z = 0;
    for (let i = 0; i < 8; i++)
      if (lights & (1 << i)) {
        x += Math.cos(towerAngle(i));
        z += Math.sin(towerAngle(i));
      }
    const many = (lights & 0xff) !== (lights & -lights);
    return { a: Math.atan2(z, x), r: many ? 96 : 76, h: many ? 40 : 30, y: 18 };
  }
  return { a: HOME, r: 104, h: 44, y: 24 };
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);

export default function CameraController({ reduce, small, tablet }: { reduce: boolean; small: boolean; tablet: boolean }) {
  const size = useThree((s) => s.size);
  const st = useRef({ first: true, pos: new THREE.Vector3(), look: new THREE.Vector3(), px: 0, py: 0, tx: 0, ty: 0, tour: 0, a: HOME });
  const tmp = useRef({ h: new THREE.Vector3(), r: new THREE.Vector3(), want: new THREE.Vector3(), look: new THREE.Vector3(), v: new THREE.Vector3() });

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
    const { h, r, want, look, v: tmpV } = tmp.current;
    const cam = state.camera as THREE.PerspectiveCamera;

    // --- the ship on the route (with its entrance from the west during the Awakening)
    live.t = journey.t;
    const p = worldAt(journey.t);
    const e = reduce ? 1 : ease(journey.intro * 1.15 - 0.1);
    const targetYaw = p.yaw;
    if (s.first) live.yaw = targetYaw;
    let dy = targetYaw - live.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    live.yaw += reduce ? dy : dy * (1 - Math.exp(-dt * 3.2));
    const ang = -live.yaw;
    h.set(Math.cos(ang), 0, Math.sin(ang));
    r.set(-h.z, 0, h.x);
    live.ship.set(p.x - h.x * (1 - e) * 46, 0, p.z - h.z * (1 - e) * 46);

    // --- the chase camera: behind the ship and off to one side, so it reads in three-quarter view
    const back = small ? 40 : 36;
    const up = small ? 16 : 14;
    const side = small ? 10 : 15;
    if (!reduce) {
      s.px = THREE.MathUtils.damp(s.px, s.tx, 1.6, dt);
      s.py = THREE.MathUtils.damp(s.py, s.ty, 1.6, dt);
    }
    const intro = 1 - e;
    want
      .copy(live.ship)
      .addScaledVector(h, -(back - intro * 18))
      .addScaledVector(r, s.px * 2.2 - side * (1 - intro))
      .setY(up + intro * 70 + s.py * 1.4);
    look.copy(live.ship).addScaledVector(h, 10 - intro * 8).setY(2.5);

    // --- the citadel tour (Council, Architecture view)
    s.tour = reduce ? (journey.council ? 1 : 0) : THREE.MathUtils.damp(s.tour, journey.council ? 1 : 0, 1.8, dt);
    if (s.tour > 0.001) {
      const shot = councilShot(journey.lights);
      let da = shot.a - s.a;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      s.a += reduce ? da : da * (1 - Math.exp(-dt * 1.6));
      const tx = CITADEL.x + Math.cos(s.a) * shot.r;
      const tz = CITADEL.z + Math.sin(s.a) * shot.r;
      want.lerp(tmpV.set(tx + s.px * 3, shot.h + s.py * 2, tz), s.tour);
      look.lerp(tmpV.set(CITADEL.x, shot.y, CITADEL.z), s.tour);
    } else {
      s.a = HOME;
    }
    if (s.first || reduce) {
      s.first = false;
      s.pos.copy(want);
      s.look.copy(look);
    } else {
      s.pos.x = THREE.MathUtils.damp(s.pos.x, want.x, 2.4, dt);
      s.pos.y = THREE.MathUtils.damp(s.pos.y, want.y, 2.4, dt);
      s.pos.z = THREE.MathUtils.damp(s.pos.z, want.z, 2.4, dt);
      s.look.x = THREE.MathUtils.damp(s.look.x, look.x, 3.2, dt);
      s.look.y = THREE.MathUtils.damp(s.look.y, look.y, 3.2, dt);
      s.look.z = THREE.MathUtils.damp(s.look.z, look.z, 3.2, dt);
    }
    cam.position.copy(s.pos);
    cam.lookAt(s.look);

    // --- lens shift: the ship rides in its lane, clear of the text
    const W = size.width;
    const H = size.height;
    const tour = s.tour;
    const sx = (small ? 0 : journey.lane * (tablet ? 0.34 : 0.4)) * (1 - tour) + (small ? 0 : tablet ? 0.3 : 0.42) * tour;
    const sy = (small ? -0.5 : -0.34) * (1 - tour) + (small ? 0.3 : 0) * tour;
    const ox = -sx * W * 0.5;
    const oy = sy * H * 0.5;
    const v = cam.view;
    if (!v || !v.enabled || Math.abs(v.offsetX - ox) > 0.5 || Math.abs(v.offsetY - oy) > 0.5 || v.fullWidth !== W || v.fullHeight !== H) {
      cam.setViewOffset(W, H, ox, oy, W, H);
    }
  }, -1);

  return null;
}
