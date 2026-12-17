"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const TORCH = 640; // diameter of the light, px (matches .page-torch)

/** The persistent 3D world is client-only WebGL, loaded after the page so it never blocks the first paint. */
const PersistentWorld = dynamic(() => import("./world/PersistentWorld"), { ssr: false });

/** Can this browser draw the world? (Checked once; no WebGL means the CSS ocean stays.) */
function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Fixed background for the whole page: the persistent world of the Digital Odyssey (the ocean,
 * the route, the citadel, the islands and the one ship), created once and kept for the whole
 * visit. Under it, a CSS night ocean stands in until WebGL is up, or for good where it is not
 * available. Plus a "torch"
 * that follows the cursor and shows a faint code/grid texture hidden in the dark. The torch
 * flares up while you scroll. On touch screens it sits mid-screen and only shows while
 * scrolling. Everything moves with transforms only, so it stays cheap.
 */
export default function Backdrop() {
  const torch = useRef<HTMLDivElement>(null);
  const texture = useRef<HTMLDivElement>(null);
  const [webgl, setWebgl] = useState(false);

  useEffect(() => {
    // Client-only capability check; the CSS ocean is the server render and the fallback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebgl(hasWebGL());
  }, []);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let hasPointer = false;
    let lastY = window.scrollY;
    let speed = 0;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      hasPointer = true;
    };
    const onLeave = () => (hasPointer = false);

    const loop = () => {
      const sy = window.scrollY;
      const delta = Math.abs(sy - lastY);
      lastY = sy;
      // Smoothed scroll speed, 0…1.
      speed += (Math.min(delta / 45, 1) - speed) * 0.1;

      if (!fine || !hasPointer) {
        tx = window.innerWidth / 2;
        ty = window.innerHeight * 0.48;
      }
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;

      const t = torch.current;
      const tex = texture.current;
      if (t && tex) {
        const left = x - TORCH / 2;
        const top = y - TORCH / 2;
        const grow = reduce ? 1 : 1 + speed * 0.35;
        t.style.transform = `translate3d(${left}px, ${top}px, 0) scale(${grow})`;
        // Undo the torch's move and scale for the texture, so it stays fixed to the screen
        // and the light just "uncovers" it.
        const shift = (grow - 1) * (TORCH / 2);
        tex.style.transform = `scale(${1 / grow}) translate3d(${shift - left}px, ${shift - top}px, 0)`;
        const base = fine && hasPointer ? 0.55 : 0;
        t.style.opacity = String(Math.min(base + speed * 1.2, 1));
      }
      raf = requestAnimationFrame(loop);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-20 overflow-hidden" aria-hidden>
      <div className="ocean-fallback absolute inset-0" />
      {webgl && <PersistentWorld />}
      <div ref={torch} className="page-torch absolute left-0 top-0 overflow-hidden opacity-0" style={{ transformOrigin: "50% 50%" }}>
        <div ref={texture} className="page-torch-texture absolute left-0 top-0" style={{ transformOrigin: "0 0" }} />
      </div>
      <div className="noise absolute inset-0" />
    </div>
  );
}
