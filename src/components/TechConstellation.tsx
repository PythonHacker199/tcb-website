"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { domains, site, type Domain } from "@/data/site";
import { scrollToId } from "@/lib/scroll";
import { journey } from "@/lib/voyage";
import { DomainIcon, IconArrow, IconClose } from "./ui/Icons";
import Reveal, { spot } from "./ui/Reveal";
import SectionHeading from "./ui/SectionHeading";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * One domain's tower of the citadel: a faceted cobalt tower with a lit seam and a crystal, the
 * same shape as the eight towers of the 3D citadel, with the domain's icon above as a hologram.
 * Each tower is a little taller or shorter, like its twin in the 3D ring.
 */
function TowerGlyph({ index }: { index: number }) {
  const h = 34 + ((index * 5) % 3) * 6; // matches the 3D ring's three heights
  const top = 96 - h;
  return (
    <g>
      <ellipse cx="80" cy="97" rx="30" ry="6" className="fill-accent/10" />
      {/* foundation */}
      <path d="M58 98 L64 91 H96 L102 98 Z" className="fill-azure" />
      {/* lit face and shadow face */}
      <path d={`M66 91 L70 ${top} H80 L80 91 Z`} className="fill-azure-2" />
      <path d={`M80 91 L80 ${top} H90 L94 91 Z`} className="fill-azure" />
      {/* seam */}
      <path d={`M80 91 V${top}`} className="stroke-accent" strokeWidth="1.2" />
      <path d={`M68 ${top + h * 0.45} H92`} className="stroke-accent/50" strokeWidth="1" />
      {/* crystal */}
      <path d={`M80 ${top - 16} L86 ${top - 6} L80 ${top + 1} L74 ${top - 6} Z`} className="fill-highlight transition-[fill] duration-500 group-hover:fill-ice" />
    </g>
  );
}

/**
 * A domain card's picture: its tower of the citadel, with the domain's icon hovering above as a
 * hologram.
 */
function Isle({ d, big = false }: { d: Domain; big?: boolean }) {
  return (
    <div className={`relative mx-auto ${big ? "h-44 w-64" : "h-32 w-48"}`}>
      <svg viewBox="0 0 160 110" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        {/* soft halo + signal pulse */}
        <circle cx="80" cy="74" r="38" className="fill-ink/[0.04] transition-opacity duration-500 group-hover:fill-ink/[0.08]" />
        {/* light beam from the tower to the hologram */}
        <path d="M70 52 L58 22 H102 L90 52 Z" className="fill-accent/[0.05] transition-opacity duration-500 group-hover:fill-accent/[0.1]" />
        <g className="origin-[80px_74px] transition-transform duration-700 group-hover:scale-[1.06]">
          <TowerGlyph index={domains.indexOf(d)} />
        </g>
        {/* hologram disc */}
        <ellipse
          cx="80"
          cy="24"
          rx="26"
          ry="6"
          className="fill-none stroke-accent/40 transition-[stroke] duration-500 group-hover:stroke-accent/80"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      </svg>
      <div className="absolute left-1/2 top-[2%] -translate-x-1/2 animate-float" style={{ animationDuration: big ? "5s" : "6s" }}>
        <div
          className={`grid place-items-center rounded-2xl border border-accent/30 bg-azure/60 text-accent shadow-[0_0_24px_var(--color-glow)] backdrop-blur-sm transition-transform duration-500 group-hover:scale-110 ${
            big ? "h-16 w-16" : "h-12 w-12"
          }`}
        >
          <DomainIcon name={d.icon} width={big ? 30 : 24} height={big ? 30 : 24} />
        </div>
      </div>
    </div>
  );
}

function DomainPanel({ d, index, onClose }: { d: Domain; index: number; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
    window.tcbLenis?.stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.tcbLenis?.start();
    };
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[60] grid place-items-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-canvas/70 backdrop-blur-md" />
      <motion.div
        layoutId={`isle-${d.title}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="isle-title"
        transition={{ duration: 0.5, ease: EASE }}
        className="glass-strong ring-gradient relative w-full max-w-xl overflow-hidden rounded-[2rem] p-6 sm:p-8"
      >
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label="Close domain"
          className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-muted transition-colors hover:text-ink"
        >
          <IconClose />
        </button>
        <div className="group">
          <Isle d={d} big />
        </div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }}>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Tower {String(index + 1).padStart(2, "0")} of {domains.length} · {d.kind === "tech" ? "Tech wing" : "Non-tech wing"}
          </p>
          <h3 id="isle-title" className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {d.title}
          </h3>
          <p className="mt-3 leading-relaxed text-muted">{d.blurb}</p>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {d.stack.map((s) => (
              <span key={s} className="chip">{s}</span>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={site.socials.instagram.href} target="_blank" rel="noreferrer" className="btn-primary">
              Join the crew <IconArrow className="h-4 w-4" />
            </a>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                setTimeout(() => scrollToId("team"), 60);
              }}
            >
              Meet the crew
            </button>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Scene 04, the Technology Citadel: the club's eight domains as the eight towers of the citadel.
 * Hovering or focusing a domain lights its tower in the 3D citadel; click one to step inside.
 */
export default function TechConstellation() {
  const [kind, setKind] = useState<"all" | "tech" | "non-tech">("all");
  const [open, setOpen] = useState<Domain | null>(null);
  const onClose = useCallback(() => setOpen(null), []);
  const list = domains.filter((d) => kind === "all" || d.kind === kind);

  return (
    <section id="domains" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-36">
      <div className="flex flex-col items-start justify-between gap-x-6 md:flex-row md:items-end">
        <SectionHeading
          eyebrow="Scene 04 · Technology Citadel"
          cmd="ls ./domains"
          title={
            <>
              Find your <span className="text-gradient">tower.</span>
            </>
          }
          sub="Eight domains, four tech and four non-tech: the eight towers of the citadel. Hover one to light it up, click to step inside."
        />
        <Reveal className="mb-10 md:mb-16">
          <div className="glass flex rounded-full p-1 text-sm" role="group" aria-label="Filter domains">
            {(["all", "tech", "non-tech"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`relative rounded-full px-4 py-1.5 capitalize transition-colors ${kind === k ? "text-canvas" : "text-muted hover:text-ink"}`}
              >
                {kind === k && (
                  <motion.span
                    layoutId="domain-pill"
                    className="absolute inset-0 -z-0 rounded-full bg-ink"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{k === "all" ? "All" : k === "tech" ? "Tech" : "Non-tech"}</span>
              </button>
            ))}
          </div>
        </Reveal>
      </div>

      <motion.ul layout className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {list.map((d, i) => (
            <motion.li
              layout
              key={d.title}
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.55, delay: (i % 4) * 0.07, ease: EASE }}
            >
              <motion.button
                layoutId={`isle-${d.title}`}
                type="button"
                onClick={() => setOpen(d)}
                onPointerMove={spot}
                onPointerEnter={() => (journey.domain = domains.indexOf(d))}
                onPointerLeave={() => (journey.domain = -1)}
                onFocus={() => (journey.domain = domains.indexOf(d))}
                onBlur={() => (journey.domain = -1)}
                aria-haspopup="dialog"
                className="glass spotlight group relative flex h-full w-full flex-col rounded-3xl p-5 text-left transition-[translate] duration-300 hover:-translate-y-1"
              >
                <span className="absolute right-5 top-5 font-mono text-[10px] uppercase tracking-wider text-subtle">{d.kind}</span>
                <Isle d={d} />
                <span className="mt-3 font-display text-xl font-semibold tracking-tight">{d.title}</span>
                <span className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{d.blurb}</span>
                <span className="mt-4 flex flex-wrap gap-1.5">
                  {d.stack.slice(0, 3).map((s) => (
                    <span key={s} className="chip">{s}</span>
                  ))}
                </span>
                <span className="mt-auto flex items-center gap-1.5 pt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-accent/80 transition-colors group-hover:text-accent">
                  Step inside <IconArrow className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </motion.button>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <AnimatePresence>{open && <DomainPanel d={open} index={domains.indexOf(open)} onClose={onClose} />}</AnimatePresence>
    </section>
  );
}
