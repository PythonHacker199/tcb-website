"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { nav, site } from "@/data/site";
import { OPEN_PALETTE } from "@/lib/scroll";
import ThemeToggle from "./ThemeToggle";
import { IconClose, IconMenu, Logo } from "./ui/Icons";

const noop = () => () => {};

export default function Nav() {
  const [active, setActive] = useState<string>("");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // Show ⌘K on Apple devices; the server renders "Ctrl K".
  const mac = useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
  const openPalette = () => window.dispatchEvent(new Event(OPEN_PALETTE));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    nav.forEach((n) => {
      const el = document.getElementById(n.id);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 md:pt-4">
      <motion.nav
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={`flex w-full max-w-5xl items-center justify-between rounded-full py-2 pl-4 pr-2 transition-all duration-500 ${
          scrolled ? "glass-strong" : "border border-transparent"
        }`}
      >
        <a href="#top" aria-label="The CodeBreakers home">
          <Logo />
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <li key={n.id}>
              <a
                href={n.href ?? `#${n.id}`}
                className={`relative rounded-full px-3.5 py-2 text-sm transition-colors ${
                  active === n.id ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {active === n.id && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-full border border-white/10 bg-white/[0.07]"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                {n.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <ThemeToggle className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 transition-colors hover:border-white/25" />
          <button
            type="button"
            onClick={openPalette}
            aria-label="Search the site"
            aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
            className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 py-2 pl-3 pr-2 text-sm text-muted transition-colors hover:border-white/20 hover:text-ink md:inline-flex"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            Search
            <kbd className="rounded-md border border-white/10 bg-black/30 px-1.5 py-px font-mono text-[10.5px] text-subtle">
              {mac ? "⌘K" : "Ctrl K"}
            </kbd>
          </button>
          <button
            type="button"
            onClick={openPalette}
            aria-label="Search the site"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 md:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>
          <a
            href={site.socials.instagram.href}
            target="_blank"
            rel="noreferrer"
            data-magnetic
            className="hidden rounded-full bg-ink px-4 py-2 text-sm font-semibold text-canvas transition-[translate] duration-300 ease-out sm:inline-flex"
          >
            Join us
          </a>
          <button
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 md:hidden"
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="glass-strong absolute inset-x-3 top-[4.5rem] rounded-3xl p-3 md:hidden"
          >
            {nav.map((n) => (
              <a
                key={n.id}
                href={n.href ?? `#${n.id}`}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-lg font-medium hover:bg-white/5"
              >
                {n.label}
                <span className="font-mono text-xs text-subtle">{n.href ?? `#${n.id}`}</span>
              </a>
            ))}
            <ThemeToggle
              withLabel
              className="w-full rounded-2xl px-4 py-3.5 text-left text-lg font-medium hover:bg-white/5"
            />
            <a
              href={site.socials.instagram.href}
              target="_blank"
              rel="noreferrer"
              className="btn-primary mt-2 w-full justify-center"
            >
              Join us on Instagram
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
