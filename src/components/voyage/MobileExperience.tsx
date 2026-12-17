"use client";

import type { RefObject } from "react";
import { STOPS } from "@/lib/voyage";

/**
 * The vertical journey on phones and tablets (below 1100px): a slim rail on the right edge with
 * the eight destinations as checkpoints and a marker that travels down it with the ship. The 3D
 * world on these screens is the light version (see PersistentWorld) and there is no
 * scroll-jacking: the rail only reports and jumps.
 */
export default function MobileExperience({
  active,
  onJump,
  railFill,
  railMarker,
}: {
  active: number;
  onJump: (i: number) => void;
  railFill: RefObject<HTMLDivElement | null>;
  railMarker: RefObject<HTMLDivElement | null>;
}) {
  const last = STOPS.length - 1;
  return (
    <div aria-hidden className="pointer-events-none fixed right-1 top-1/2 z-40 h-[min(54vh,440px)] w-5 -translate-y-1/2 sm:right-2 min-[1100px]:hidden">
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/12" />
      <div ref={railFill} className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 origin-top bg-accent" style={{ transform: "scaleY(0)" }} />
      {STOPS.map((s, i) => (
        <button
          key={s.id}
          type="button"
          tabIndex={-1}
          onClick={() => onJump(i)}
          className="pointer-events-auto absolute left-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center"
          style={{ top: `${(i / last) * 100}%` }}
          aria-label={`Sail to ${s.name}`}
        >
          <span
            className={`block rotate-45 border transition-all duration-300 ${
              i <= active ? "h-2 w-2 border-accent bg-accent shadow-[0_0_8px_var(--color-accent)]" : "h-1.5 w-1.5 border-white/30 bg-canvas"
            }`}
          />
        </button>
      ))}
      <div ref={railMarker} className="absolute left-1/2 top-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2">
        <svg viewBox="-10 -10 20 20" className="h-full w-full drop-shadow-[0_0_6px_var(--color-accent)]">
          <path d="M0 9 L-6 -7 L0 -3 L6 -7 Z" className="fill-highlight" />
        </svg>
      </div>
    </div>
  );
}
