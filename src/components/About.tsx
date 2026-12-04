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
        eyebrow="Sector 02 · Community Planet"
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
    </section>
  );
}
