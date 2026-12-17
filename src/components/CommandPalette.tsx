"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { nav, site } from "@/data/site";
import { groupLabels, sortMembers } from "@/lib/content/derive";
import type { ClubEvent, Member } from "@/lib/content/types";
import { OPEN_MEMBER, OPEN_PALETTE, scrollToId } from "@/lib/scroll";
import { toggleTheme } from "@/lib/theme";
import Avatar from "./ui/Avatar";
import { IconInstagram, IconLinkedIn, IconX } from "./ui/Icons";

type Group = "Go to" | "People" | "Events" | "Links";

type Item = {
  id: string;
  group: Group;
  label: string;
  hint?: string;
  keywords?: string;
  external?: boolean;
  icon: ReactNode;
  run: () => void;
};

const GROUP_ORDER: Group[] = ["Go to", "People", "Events", "Links"];
/** How many of each group to show before the visitor types anything. */
const IDLE_CAP: Record<Group, number> = { "Go to": 99, People: 4, Events: 3, Links: 99 };

const Hash = () => <span className="font-mono text-sm text-accent">#</span>;
const Lock = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 1 1 8 0v3" />
  </svg>
);

/** Higher is a better match; 0 means hide. */
function score(item: Item, q: string) {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  if (label.startsWith(q)) return 4;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 3;
  if (label.includes(q)) return 2;
  if (`${item.hint ?? ""} ${item.keywords ?? ""}`.toLowerCase().includes(q)) return 1;
  return 0;
}

/** Ctrl/⌘ + K: jump to any section, person or event, or open the club's links. */
export default function CommandPalette({
  members,
  events,
  currentSession,
}: {
  members: Member[];
  events: ClubEvent[];
  currentSession: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const router = useRouter();

  const close = () => {
    setOpen(false);
    setQ("");
    setActive(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setQ("");
        setActive(0);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE, onOpen);
    };
  }, []);

  // Freeze page scrolling while open and give focus back to where it was on close.
  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    window.tcbLenis?.stop();
    return () => {
      window.tcbLenis?.start();
      returnFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (id: string) => () => scrollToId(id);
    const link = (href: string) => () => window.open(href, "_blank", "noopener,noreferrer");
    const current = (m: Member) => m.session === currentSession;
    // Current team first, then alumni (newest session first), each in roster order.
    const people = sortMembers(members).sort(
      (a, b) => Number(current(b)) - Number(current(a)) || b.session.localeCompare(a.session),
    );
    return [
      { id: "s-top", group: "Go to", label: "Home", keywords: "top hero start", icon: <Hash />, run: go("top") },
      ...nav.map((n): Item => ({ id: `s-${n.id}`, group: "Go to", label: n.label, keywords: n.id, icon: <Hash />, run: go(n.id) })),
      ...people.map(
        (m): Item => ({
          id: `m-${m.id}`,
          group: "People",
          label: m.name,
          hint: `${m.role} · ${current(m) ? groupLabels[m.group] : `Alumni ${m.session}`}`,
          keywords: `${m.role} ${m.session} ${groupLabels[m.group]} ${current(m) ? "" : "alumni"}`,
          icon: <Avatar name={m.name} src={m.photo} className="h-7 w-7 text-[9px]" rounded="rounded-lg" />,
          run: () => window.dispatchEvent(new CustomEvent<string>(OPEN_MEMBER, { detail: m.id })),
        }),
      ),
      ...events.map(
        (ev): Item => ({
          id: `e-${ev.id}`,
          group: "Events",
          label: ev.title,
          hint: `${ev.date}${ev.upcoming ? " · upcoming" : ""}`,
          keywords: `${ev.year} event ${ev.description}`,
          icon: (
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-azure font-mono text-[10px] text-accent">
              {ev.year.slice(-2)}
            </span>
          ),
          run: go("events"),
        }),
      ),
      { id: "l-theme", group: "Links", label: "Switch theme", hint: "Night ⇄ Dusk", keywords: "theme colour color palette dark lavender dusk ink night cobalt", icon: <span className="h-3.5 w-3.5 rounded-full" style={{ background: "conic-gradient(from 225deg, #3b7be3 0 50%, #b3a4db 50% 100%)" }} />, run: toggleTheme },
      { id: "l-ig", group: "Links", label: "Instagram", hint: site.socials.instagram.label, external: true, icon: <IconInstagram className="h-4 w-4" />, run: link(site.socials.instagram.href) },
      { id: "l-li", group: "Links", label: "LinkedIn", hint: site.socials.linkedin.label, external: true, icon: <IconLinkedIn className="h-4 w-4" />, run: link(site.socials.linkedin.href) },
      { id: "l-x", group: "Links", label: "X", hint: site.socials.x.label, keywords: "twitter", external: true, icon: <IconX className="h-4 w-4" />, run: link(site.socials.x.href) },
      { id: "l-admin", group: "Links", label: "Admin panel", hint: "For the core team", keywords: "login edit manage", icon: <Lock />, run: () => router.push("/admin") },
    ];
  }, [members, events, currentSession, router]);

  const needle = q.trim().toLowerCase();
  const results = useMemo(() => {
    const scored = items.map((it) => ({ it, s: score(it, needle) })).filter((x) => x.s > 0);
    if (!needle) {
      const seen: Partial<Record<Group, number>> = {};
      return scored
        .filter(({ it }) => (seen[it.group] = (seen[it.group] ?? 0) + 1) <= IDLE_CAP[it.group])
        .map((x) => x.it);
    }
    return scored
      .sort((a, b) => GROUP_ORDER.indexOf(a.it.group) - GROUP_ORDER.indexOf(b.it.group) || b.s - a.s)
      .slice(0, 40)
      .map((x) => x.it);
  }, [items, needle]);

  const sel = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const choose = (it?: Item) => {
    if (!it) return;
    close();
    // Run after the palette has closed and page scrolling is back on.
    setTimeout(it.run, 60);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = results.length;
    if (e.key === "ArrowDown" && n) {
      e.preventDefault();
      setActive((sel + 1) % n);
    } else if (e.key === "ArrowUp" && n) {
      e.preventDefault();
      setActive((sel - 1 + n) % n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={close} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search the site"
            initial={{ y: -12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl shadow-black/60"
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-subtle" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                autoFocus
                data-palette-input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                placeholder="Search sections, people, events…"
                className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-subtle"
                role="combobox"
                aria-expanded="true"
                aria-controls="tcb-palette-list"
                aria-autocomplete="list"
                aria-activedescendant={results[sel] ? `pal-${results[sel].id}` : undefined}
              />
              <kbd className="rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-subtle">esc</kbd>
            </div>

            <div
              ref={list}
              id="tcb-palette-list"
              role="listbox"
              data-lenis-prevent
              className="max-h-[min(420px,60vh)] overflow-y-auto overscroll-contain p-2"
            >
              {results.length === 0 && (
                <p className="px-3 py-10 text-center text-sm text-subtle">No results for “{q}”.</p>
              )}
              {results.map((it, i) => (
                <div key={it.id}>
                  {it.group !== results[i - 1]?.group && (
                    <div className="px-3 pb-1.5 pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-subtle">
                      {it.group}
                    </div>
                  )}
                  <button
                    type="button"
                    id={`pal-${it.id}`}
                    role="option"
                    aria-selected={i === sel}
                    tabIndex={-1}
                    data-idx={i}
                    onMouseMove={() => i !== sel && setActive(i)}
                    onClick={() => choose(it)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                      i === sel ? "bg-white/[0.06]" : ""
                    }`}
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center text-muted">{it.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{it.label}</span>
                      {it.hint && <span className="block truncate text-xs text-subtle">{it.hint}</span>}
                    </span>
                    {it.external ? (
                      <span className="font-mono text-xs text-subtle">↗</span>
                    ) : i === sel ? (
                      <span className="font-mono text-xs text-accent">↵</span>
                    ) : null}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4 border-t border-white/[0.07] px-4 py-2.5 font-mono text-[10.5px] text-subtle">
              <span>
                <kbd className="text-muted">↑↓</kbd> move
              </span>
              <span>
                <kbd className="text-muted">↵</kbd> open
              </span>
              <span className="ml-auto hidden sm:inline">
                <kbd className="text-muted">Ctrl K</kbd> toggle
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
