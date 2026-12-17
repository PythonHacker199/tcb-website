"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { journey } from "@/lib/voyage";
import CameraController from "./CameraController";
import CitadelEnvironment from "./CitadelEnvironment";
import DigitalIslands from "./DigitalIsland";
import OceanEnvironment, { FOG_FAR, FOG_NEAR, HORIZON } from "./OceanEnvironment";
import PirateShip from "./PirateShip";
import ShipMotionPath from "./ShipMotionPath";
import { MOON, PAL, SHARED } from "./shared";

/**
 * The persistent world behind the whole page: one WebGL canvas, created once and never rebuilt
 * while you move between sections. Its parts (the ocean, the pathway, the citadel, the islands,
 * the ship and the camera) all read the shared journey state that VoyageController writes, so
 * WebGL rendering stays independent of the HTML content.
 *
 * Cost control: no post-processing, tone mapping off (palette colours stay exact), capped pixel
 * ratio (1 on phones), fewer motes and no horizon spires or bridges on phones, paused while the
 * Events Grand Prix (its own 3D scene) fills the screen and while the tab is hidden, and a still
 * frame redrawn only on scroll under prefers-reduced-motion.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Clock and the Awakening values every shader reads. */
function Driver({ reduce }: { reduce: boolean }) {
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (!reduce) SHARED.uTime.value += dt;
    SHARED.uMotion.value = reduce ? 0 : 1;
    const i = reduce ? 1 : journey.intro;
    SHARED.uSignal.value = smooth(0, 0.55, i); // the signal sweeps out first…
    SHARED.uReveal.value = smooth(0.12, 0.75, i); // …and the ocean lights up behind it
  }, -2);
  return null;
}

/** Under reduced motion the scene is a still frame, redrawn only when the page scrolls. */
function RedrawOnScroll() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => invalidate());
    };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [invalidate]);
  return null;
}

export default function PersistentWorld() {
  const [reduce] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [small] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [tablet] = useState(() => window.matchMedia("(max-width: 1099px)").matches);
  const [running, setRunning] = useState(true);

  // Pause while the Events Grand Prix covers the screen (it runs its own 3D scene) or the tab is hidden.
  useEffect(() => {
    let raf = 0;
    let last = true;
    const tick = () => {
      const on = !journey.racing && !document.hidden;
      if (on !== last) {
        last = on;
        setRunning(on);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onVis = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={reduce ? "demand" : running ? "always" : "never"}
      dpr={small ? 1 : tablet ? [1, 1.25] : [1, 1.5]}
      flat
      camera={{ fov: 38, near: 0.5, far: 1100, position: [0, 60, -40] }}
      gl={{ antialias: !small, alpha: false, powerPreference: "high-performance", stencil: false }}
      fallback={null}
    >
      <color attach="background" args={[HORIZON]} />
      <fog attach="fog" args={[HORIZON, FOG_NEAR, FOG_FAR]} />
      <hemisphereLight args={[PAL.ice, PAL.night, 0.65]} />
      <directionalLight position={[MOON.x * 100, MOON.y * 100, MOON.z * 100]} intensity={1.2} color={PAL.ice2} />
      <ambientLight intensity={0.12} color={PAL.lavender} />
      {reduce && <RedrawOnScroll />}
      <Driver reduce={reduce} />
      <CameraController reduce={reduce} small={small} tablet={tablet} />
      <OceanEnvironment small={small} pixel={small ? 1 : 1.5} />
      <ShipMotionPath />
      <CitadelEnvironment small={small} />
      <DigitalIslands />
      <PirateShip />
    </Canvas>
  );
}
