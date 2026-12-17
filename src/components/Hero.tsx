"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/data/site";
import TorchReveal from "./TorchReveal";
import { IconArrowDown } from "./ui/Icons";
import type { Pointer } from "./three/Mascot";

const HeroScene = dynamic(() => import("./three/HeroScene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-end pb-24 lg:place-items-center lg:pb-0 lg:pl-[45%]">
      <div className="h-40 w-40 animate-pulse rounded-full bg-azure-2/20 blur-2xl" />
    </div>
  ),
});

const lines = [
  "Hi! I'm Byte, TCB's mascot 👋",
  "git commit -m \"made a new friend\"",
  "Psst… scroll down, we're setting sail ⛵",
  "I run on coffee and merge conflicts ☕",
  "Breaking codes since day one 🐾",
  "Try clicking me again. I dare you.",
  "Hoodie season is every season 💜",
];

const terminal = [
  { cmd: "git clone tcb/club-2026", out: "Cloning into 'club-2026'… done." },
  { cmd: "npm run build-dreams", out: "✓ 55+ members online · 4 events shipped" },
  { cmd: "./join --you", out: "Waiting for your first commit…" },
];

function Terminal() {
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (step >= terminal.length) return;
    const cmd = terminal[step].cmd;
    let i = 0;
    const id = setInterval(() => {
      i++;
      setTyped(cmd.slice(0, i));
      if (i >= cmd.length) {
        clearInterval(id);
        setTimeout(() => {
          setStep((s) => s + 1);
          setTyped("");
        }, 650);
      }
    }, 45);
    return () => clearInterval(id);
  }, [step]);

  return (
    <div className="glass-strong w-full max-w-md overflow-hidden rounded-2xl font-mono text-[12.5px]">
      <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-[11px] text-subtle">~/tcb · zsh</span>
      </div>
      <div className="space-y-1.5 px-4 py-3.5 leading-relaxed">
        {terminal.slice(0, step).map((l) => (
          <div key={l.cmd}>
            <div>
              <span className="text-accent">➜</span> <span className="text-azure-2">~</span> {l.cmd}
            </div>
            <div className="text-muted">{l.out}</div>
          </div>
        ))}
        {step < terminal.length && (
          <div>
            <span className="text-accent">➜</span> <span className="text-azure-2">~</span> {typed}
            <span className="ml-0.5 inline-block h-3.5 w-[7px] translate-y-0.5 animate-blink bg-accent" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Hero({ session }: { session: string }) {
  const ref = useRef<HTMLElement>(null);
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const [bubble, setBubble] = useState(0);
  const [showBubble, setShowBubble] = useState(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      pointer.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    const t = setTimeout(() => setShowBubble(true), 1600);
    return () => {
      window.removeEventListener("pointermove", onMove);
      clearTimeout(t);
    };
  }, []);

  const onPoke = useCallback(() => {
    setShowBubble(true);
    setBubble((b) => (b + 1) % lines.length);
  }, []);

  return (
    <section ref={ref} id="top" className="relative isolate w-full overflow-hidden lg:h-[100svh] lg:min-h-[640px]">
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none relative z-10 mx-auto flex max-w-7xl flex-col justify-start px-5 pt-28 sm:px-8 lg:h-full lg:justify-center lg:pt-16">
        <div className="pointer-events-auto max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-xs text-muted backdrop-blur"
          >
            <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
              Session {session.replace("-", " – ")}
            </span>
            {site.college}
          </motion.div>

          <h1 className="section-title text-[13vw] leading-[0.92] sm:text-7xl lg:text-[5.6rem]">
            {["Breaking", "Codes,"].map((w, i) => (
              <motion.span
                key={w}
                className="mr-[0.22em] inline-block text-gradient-soft"
                initial={{ opacity: 0, y: 40, rotateX: -60 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.9, delay: 0.3 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                {w}
              </motion.span>
            ))}
            <br />
            {["Creating", "Minds."].map((w, i) => (
              <motion.span
                key={w}
                className="mr-[0.22em] inline-block text-gradient"
                initial={{ opacity: 0, y: 40, rotateX: -60 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.9, delay: 0.46 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7 }}
            className="mt-6 max-w-lg text-base text-muted sm:text-lg"
          >
            {site.name}: a community of dreamers, builders and creators. Hackathons, code, design and
            chaos, shipped together.{" "}
            <span className="hidden text-ink/80 lg:inline">Say hi to Byte →</span>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.85 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <a href="#about" className="btn-primary">
              Set sail ⛵
            </a>
            <a href="#team" className="btn-ghost">
              Meet the crew
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.1 }}
            className="mt-10 hidden lg:block"
          >
            <Terminal />
          </motion.div>
        </div>
      </div>

      {/* Byte: own block under the copy on phones, full-bleed behind it on desktop */}
      <div className="relative mx-auto mt-2 h-[min(105vw,460px)] w-full max-w-md lg:absolute lg:inset-0 lg:mt-0 lg:h-auto lg:max-w-none">
        <TorchReveal className="absolute inset-0 lg:left-[36%]" />
        <HeroScene pointer={pointer} onPoke={onPoke} />
        <p className="pointer-events-none absolute bottom-7 right-[8%] hidden font-mono text-[11px] uppercase tracking-[0.18em] text-subtle lg:block">
          Move your cursor around Byte · there&apos;s code hiding in the dark
        </p>
        <AnimatePresence mode="wait">
          {showBubble && (
            <motion.div
              key={bubble}
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
              className="glass pointer-events-none absolute left-1/2 top-[2%] z-10 -translate-x-1/2 whitespace-nowrap rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm font-medium lg:left-auto lg:right-[7%] lg:top-[17%] lg:translate-x-0 xl:right-[9%]"
            >
              {lines[bubble]}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <a
        href="#about"
        className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-subtle lg:flex"
      >
        Scroll to set sail
        <span className="grid h-9 w-6 place-items-start justify-center rounded-full border border-white/15 pt-1.5">
          <IconArrowDown className="h-3 w-3 animate-bounce" />
        </span>
      </a>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-canvas to-transparent lg:h-40" />
    </section>
  );
}
