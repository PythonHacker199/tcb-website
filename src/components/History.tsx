"use client";

import { motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { sortTenures, tenurePending } from "@/lib/content/derive";
import type { Tenure } from "@/lib/content/types";
import { IconChevron } from "./ui/Icons";
import SectionHeading from "./ui/SectionHeading";

function sha(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}

function Row({ k, v }: { k: string; v?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/5 py-2.5 last:border-0">
      <span className="font-mono text-[11px] uppercase tracking-wider text-subtle">{k}</span>
      <span className={`text-right text-sm font-medium ${v ? "text-ink" : "text-subtle italic"}`}>{v || "to be added"}</span>
    </div>
  );
}

function TenureCard({ t, head }: { t: Tenure; head: boolean }) {
  const pending = tenurePending(t);
  return (
    <div
      className={`h-full rounded-3xl p-6 ${
        pending ? "border border-dashed border-gold/30 bg-surface/85 backdrop-blur-xl" : "glass-strong ring-gradient"
      }`}
    >
      <div className="font-mono text-[11.5px] leading-relaxed">
        <span className="text-gold">commit {sha(t.session)}</span>
        <span className="text-muted"> (</span>
        {head && <span className="font-semibold text-accent">HEAD → main, </span>}
        <span className="text-accent">tag: {t.session}</span>
        <span className="text-muted">)</span>
      </div>
      <div className="mt-4 font-display text-4xl font-semibold tracking-tight">{t.session.replace("-", " – ")}</div>
      {pending ? (
        <div className="mt-5 space-y-3">
          <div className="font-mono text-xs text-gold">⚠ changes not yet committed</div>
          <p className="text-sm leading-relaxed text-muted">
            Leadership records for this session are being restored from the archives. Check back soon.
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <Row k="President" v={t.president} />
          <Row k="Vice President" v={t.vicePresident} />
          <Row k="Teacher-in-charge" v={t.teachersInCharge?.join(", ")} />
        </div>
      )}
      {t.highlight && (
        <p className="mt-5 border-l-2 border-accent/50 pl-3 text-sm leading-relaxed text-muted">{t.highlight}</p>
      )}
    </div>
  );
}

export default function History({ tenures }: { tenures: Tenure[] }) {
  const chrono = useMemo(() => sortTenures(tenures).reverse(), [tenures]); // oldest → newest
  const [active, setActive] = useState(Math.max(0, chrono.length - 1));
  const startX = useRef<number | null>(null);
  const go = (d: number) => setActive((a) => Math.min(chrono.length - 1, Math.max(0, a + d)));

  return (
    <section id="history" className="relative overflow-hidden py-28 md:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Sector 05 · Archive Nebula"
          cmd="git log --graph --tags"
          title={
            <>
              Every era, <span className="text-gradient">committed.</span>
            </>
          }
          sub="Presidents, Vice Presidents and Teachers-in-charge, archived year by year. Drag, swipe, use the arrows or pick a year on the timeline."
        />
      </div>

      {/* 3D coverflow */}
      <div
        className="relative mx-auto h-[440px] max-w-6xl select-none outline-none [perspective:1400px]"
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label="Club history"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current === null) return;
          const dx = e.clientX - startX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          startX.current = null;
        }}
      >
        <div className="preserve-3d absolute inset-0">
          {chrono.map((t, i) => {
            const off = i - active;
            const abs = Math.abs(off);
            return (
              <motion.div
                key={t.id}
                className="absolute left-1/2 top-0 h-[400px] w-[min(380px,82vw)] cursor-pointer"
                style={{ zIndex: 20 - abs, x: "-50%" }}
                animate={{
                  translateX: `${off * 62}%`,
                  translateZ: -abs * 180,
                  rotateY: -off * 32,
                  opacity: abs > 2 ? 0 : 1 - abs * 0.28,
                  filter: abs === 0 ? "blur(0px)" : `blur(${abs * 1.5}px)`,
                }}
                transition={{ type: "spring", stiffness: 170, damping: 24 }}
                onClick={() => setActive(i)}
              >
                <TenureCard t={t} head={i === chrono.length - 1} />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* git rail */}
      <div className="mx-auto mt-8 max-w-3xl px-5">
        <div className="flex items-center gap-4">
          <button aria-label="Previous tenure" onClick={() => go(-1)} disabled={active === 0} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10 disabled:opacity-30">
            <IconChevron dir="left" />
          </button>
          <div className="relative flex flex-1 items-center justify-between">
            <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-white/5 via-white/20 to-accent/60" />
            {chrono.map((t, i) => (
              <button
                key={t.id}
                onClick={() => setActive(i)}
                className="group relative z-10 flex flex-col items-center"
                aria-label={`Show ${t.session}`}
              >
                <span
                  className={`block rounded-full border-2 transition-all duration-300 ${
                    i === active
                      ? "h-5 w-5 border-accent bg-accent shadow-[0_0_14px_rgb(19_205_206_/_0.6)]"
                      : tenurePending(t)
                        ? "h-3.5 w-3.5 border-dashed border-gold/60 bg-canvas"
                        : "h-3.5 w-3.5 border-white/40 bg-canvas group-hover:border-accent"
                  }`}
                />
                <span className={`absolute top-7 whitespace-nowrap font-mono text-[11px] ${i === active ? "text-ink" : "text-subtle"}`}>
                  {t.session}
                </span>
              </button>
            ))}
          </div>
          <button aria-label="Next tenure" onClick={() => go(1)} disabled={active === chrono.length - 1} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10 disabled:opacity-30">
            <IconChevron />
          </button>
        </div>
      </div>
    </section>
  );
}
