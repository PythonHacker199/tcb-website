"use client";

import { ZONES } from "@/lib/route";
import { scrollToId } from "@/lib/scroll";
import { STOPS } from "@/lib/voyage";
import SectionHeading from "./ui/SectionHeading";
import { VoyageChart, useActiveStop } from "./voyage/InteractiveNavigation";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Scene 02, the Voyage: the route laid out before the ship sets off. The chart is the same one
 * the ship sails (and the one in the navigation), so every destination here is one tap away.
 */
export default function Voyage() {
  const active = useActiveStop();
  return (
    <section id="voyage" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-36">
      <div className="max-w-3xl">
        <SectionHeading
          eyebrow="Scene 02 · The Voyage"
          cmd="cat ./route"
          title={
            <>
              One ship. <span className="text-gradient">Eight harbours.</span>
            </>
          }
          sub="Scroll and the ship sails this route: across the open ocean, through the gates of the citadel and into its inner halls. Tap any destination on the chart to sail straight there."
        />
        <div className="glass-strong rounded-[1.75rem] p-3 sm:p-5">
          <VoyageChart active={active} onJump={(i) => scrollToId(STOPS[i].id)} className="block h-auto w-full" />
        </div>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {ZONES.map((z, zi) => (
            <li key={z.name} className="glass rounded-2xl p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">Zone {zi + 1}</p>
              <p className="mt-1 font-display text-lg font-bold">{z.name}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {STOPS.map((s, i) => ({ s, i }))
                  .filter(({ s }) => s.zone === zi)
                  .map(({ s, i }) => `${pad(i + 1)} ${s.name}`)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
