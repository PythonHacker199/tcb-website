"use client";

import { site } from "@/data/site";
import type { Stat } from "@/lib/content/types";
import CountUp from "./ui/CountUp";
import Reveal, { spot } from "./ui/Reveal";
import SectionHeading from "./ui/SectionHeading";

export default function About({ stats }: { stats: Stat[] }) {
  return (
    <section id="about" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-36">
      <SectionHeading
        eyebrow="Scene 03 · Community Harbor"
        cmd="whoami"
        title={
          <>
            Not just a club. <span className="text-gradient">A community that ships.</span>
          </>
        }
        sub={site.about}
      />

      {/* stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08}>
            <div onPointerMove={spot} className="glass spotlight group h-full rounded-3xl p-5 md:p-6">
              <div className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
                <CountUp to={s.value} prefix={s.prefix} suffix={s.suffix} />
              </div>
              <div className="mt-2 text-sm font-medium text-ink/90">{s.label}</div>
              <div className="mt-0.5 font-mono text-[11px] text-subtle">{s.sub}</div>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal delay={0.2}>
        <a
          href="/about"
          data-magnetic
          className="group mt-10 inline-flex min-h-11 items-center gap-3 rounded-full border border-white/15 bg-white/5 py-3 pl-5 pr-4 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent/15"
        >
          Read our origin story
          <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
      </Reveal>
    </section>
  );
}
