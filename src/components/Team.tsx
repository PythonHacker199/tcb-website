"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { site } from "@/data/site";
import { achievementsOf, categoryLabels, groupLabels, groupOrder, lpaText, positionText, sessionsOf, sortMembers } from "@/lib/content/derive";
import type { Achievement, Member, MemberGroup } from "@/lib/content/types";
import { OPEN_MEMBER, scrollToId } from "@/lib/scroll";
import Avatar from "./ui/Avatar";
import { IconGitHub, IconLinkedIn } from "./ui/Icons";
import SectionHeading from "./ui/SectionHeading";
import dynamic from "next/dynamic";

// The two exhibition views load on demand; the Directory (below) is the original team UI.
const GalleryView = dynamic(() => import("./council/GalleryView"), { ssr: false, loading: () => <div className="h-[600px]" /> });
const ArchitectureView = dynamic(() => import("./council/ArchitectureView"), { ssr: false, loading: () => <div className="h-[600px]" /> });

type View = "architecture" | "gallery" | "directory";
const VIEWS: { id: View; label: string; hint: string }[] = [
  { id: "architecture", label: "Architecture", hint: "Walk the citadel floor by floor" },
  { id: "gallery", label: "Gallery", hint: "Every member as a floating card" },
  { id: "directory", label: "Directory", hint: "Search, filter and every past session" },
];

function roleColor(role: string) {
  if (/president/i.test(role)) return "#d9b26b";
  if (/co-lead/i.test(role)) return "#b3a4db";
  if (/lead/i.test(role)) return "#3b7be3";
  return "#a0a8ae";
}

function Trophy({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </svg>
  );
}

function MemberCard({ m, i, wins, onOpen }: { m: Member; i: number; wins: number; onOpen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  const c = roleColor(m.role);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.5, delay: Math.min(i * 0.025, 0.4), ease: [0.22, 1, 0.36, 1] }}
      className="[perspective:900px]"
    >
      <div
        ref={ref}
        role="button"
        tabIndex={0}
        aria-label={`Open ${m.name}'s profile`}
        onClick={onOpen}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="group glass relative cursor-pointer overflow-hidden rounded-3xl p-2.5 transition-transform duration-200 ease-out will-change-transform"
        style={{ transform: "rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))" }}
      >
        <Avatar name={m.name} src={m.photo} className="aspect-[4/5] w-full text-2xl" rounded="rounded-[18px]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: "radial-gradient(300px circle at var(--mx,50%) var(--my,50%), rgb(59 123 227 / 0.12), transparent 50%)" }}
        />
        <div className="absolute inset-x-2.5 bottom-2.5 rounded-b-[18px] bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3.5 pb-3.5 pt-14">
          <div className="text-[15px] font-semibold leading-tight">{m.name}</div>
          <div className="mt-1 flex items-center gap-1.5 text-xs" style={{ color: c }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
            {m.role}
          </div>
        </div>
        {wins > 0 && (
          <div className="absolute left-4 top-4 flex items-center gap-1 rounded-full border border-white/10 bg-black/55 px-2 py-1 font-mono text-[10px] text-accent backdrop-blur">
            <Trophy className="h-3 w-3" /> {wins}
          </div>
        )}
        <div className="absolute right-4 top-4 rounded-full bg-black/55 px-2 py-1 text-[10px] text-white/80 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
          View profile
        </div>
      </div>
    </motion.div>
  );
}

function AchievementLine({ a }: { a: Achievement }) {
  const detail = a.category === "placement" ? lpaText(a) : positionText(a.position);
  return (
    <li className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-3.5 py-2.5">
      <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">
          {a.title}
          {a.org && <span className="text-muted"> · {a.org}</span>}
        </div>
        <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-wider text-subtle">
          {[categoryLabels[a.category], detail, a.year].filter(Boolean).join(" · ")}
        </div>
      </div>
    </li>
  );
}

function MemberModal({ m, items, current, onClose }: { m: Member; items: Achievement[]; current: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const alumni = m.session !== current;

  return (
    <motion.div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={m.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <motion.div
        className="glass-strong relative grid w-full max-w-3xl overflow-hidden rounded-3xl md:grid-cols-[280px_1fr]"
        initial={{ y: 30, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
      >
        <Avatar name={m.name} src={m.photo} className="aspect-[4/3] w-full text-4xl md:aspect-auto md:h-full" rounded="rounded-none" />
        <div className="max-h-[70svh] overflow-y-auto p-6 md:max-h-[560px] md:p-8">
          <button onClick={onClose} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-sm text-white/80 backdrop-blur hover:text-white" aria-label="Close">
            ✕
          </button>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
            <span className="rounded-md bg-azure px-2 py-0.5 text-accent">{groupLabels[m.group]}</span>
            <span className="text-subtle">Session {m.session}</span>
            {alumni && <span className="rounded-md border border-white/10 px-2 py-0.5 text-muted">Alumni</span>}
          </div>
          <h3 className="mt-3 font-display text-3xl font-semibold tracking-tight">{m.name}</h3>
          <div className="mt-1 text-sm" style={{ color: roleColor(m.role) }}>{m.role}</div>
          {m.bio && <p className="mt-4 text-sm leading-relaxed text-muted">{m.bio}</p>}
          {(m.github || m.linkedin) && (
            <div className="mt-5 flex gap-2">
              {m.github && (
                <a href={m.github} target="_blank" rel="noreferrer" className="btn-ghost !px-3.5 !py-2 text-sm">
                  <IconGitHub className="h-4 w-4" /> GitHub
                </a>
              )}
              {m.linkedin && (
                <a href={m.linkedin} target="_blank" rel="noreferrer" className="btn-ghost !px-3.5 !py-2 text-sm">
                  <IconLinkedIn className="h-4 w-4" /> LinkedIn
                </a>
              )}
            </div>
          )}
          <div className="mt-7">
            <div className="eyebrow !text-[10.5px]">Achievements</div>
            {items.length ? (
              <ul className="mt-3 space-y-2">
                {items.map((a) => (
                  <AchievementLine key={a.id} a={a} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-subtle">Nothing logged yet. The next win goes here.</p>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Team({
  members,
  achievements,
  currentSession,
}: {
  members: Member[];
  achievements: Achievement[];
  currentSession: string;
}) {
  const sessions = useMemo(() => sessionsOf(members, currentSession), [members, currentSession]);
  const [session, setSession] = useState(currentSession);
  const inSession = useMemo(() => sortMembers(members.filter((m) => m.session === session)), [members, session]);
  const groups = groupOrder.filter((g) => inSession.some((m) => m.group === g));
  const [pick, setGroup] = useState<MemberGroup>("core");
  const group = groups.includes(pick) ? pick : groups[0] ?? "core";
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Member | null>(null);
  const [view, setView] = useState<View>("gallery");

  // The command palette asks for a member by id: show their session and group, then open the card.
  useEffect(() => {
    const onOpenMember = (e: Event) => {
      const m = members.find((x) => x.id === (e as CustomEvent<string>).detail);
      if (!m) return;
      setSession(m.session);
      setGroup(m.group);
      setQ("");
      setView("directory");
      scrollToId("team");
      setOpen(m);
    };
    window.addEventListener(OPEN_MEMBER, onOpenMember);
    return () => window.removeEventListener(OPEN_MEMBER, onOpenMember);
  }, [members]);

  const list = inSession.filter((m) => (q ? `${m.name} ${m.role}`.toLowerCase().includes(q.toLowerCase()) : m.group === group));
  const winsFor = (name: string) => achievementsOf(name, achievements).length;
  const isCurrent = session === currentSession;

  return (
    <section id="team" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-36">
      <SectionHeading
        eyebrow={isCurrent ? `Scene 08 · The Council · ${session}` : `Scene 08 · The Council · Alumni ${session}`}
        cmd="ls ./team --all-sessions"
        title={
          <>
            The humans behind <span className="text-gradient">the code.</span>
          </>
        }
        sub="Leads, executives and members who keep TCB running, plus every crew that came before. Open a card to see their achievements."
      />

      {/* the exhibition switch: one roster, three ways in */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="council-views" role="tablist" aria-label="How to view the team">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              id={`council-tab-${v.id}`}
              aria-selected={view === v.id}
              aria-controls="council-view"
              onClick={() => setView(v.id)}
              className="council-view-tab"
            >
              {view === v.id && <motion.span layoutId="council-view" className="council-view-on" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <span className="relative block">{v.label}</span>
              <span className="relative block text-[10px] font-normal normal-case tracking-normal opacity-70">{v.hint}</span>
            </button>
          ))}
        </div>
        {view !== "directory" && sessions.length > 1 && (
          <div className="flex items-center gap-1 self-start rounded-full border border-white/10 bg-white/[0.03] p-1 md:self-auto" role="group" aria-label="Session">
            {sessions.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={session === s}
                onClick={() => setSession(s)}
                className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${session === s ? "bg-azure text-accent" : "text-muted hover:text-ink"}`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div id="council-view" role="tabpanel" aria-labelledby={`council-tab-${view}`}>
      {view === "architecture" && <ArchitectureView key={session} members={inSession} onProfile={setOpen} />}
      {view === "gallery" && <GalleryView key={session} members={inSession} onProfile={setOpen} />}
      {view === "directory" && (
      <>
      <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {!q &&
            groups.map((g) => {
              const count = inSession.filter((m) => m.group === g).length;
              return (
                <button
                  key={g}
                  onClick={() => setGroup(g)}
                  className={`relative flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                    group === g ? "border-transparent text-canvas" : "border-white/10 bg-white/[0.03] text-muted hover:text-ink"
                  }`}
                >
                  {group === g && <motion.span layoutId="team-pill" className="absolute inset-0 rounded-full bg-accent" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <span className="relative">{groupLabels[g]}</span>
                  <span className={`relative rounded-full px-1.5 font-mono text-[10px] ${group === g ? "bg-canvas/15" : "bg-white/10"}`}>{count}</span>
                </button>
              );
            })}
          {q && <span className="text-sm text-muted">{list.length} match{list.length === 1 ? "" : "es"} in {session}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sessions.length > 1 && (
            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1" role="tablist" aria-label="Session">
              {sessions.map((s) => (
                <button
                  key={s}
                  role="tab"
                  aria-selected={session === s}
                  onClick={() => setSession(s)}
                  className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${session === s ? "bg-azure text-accent" : "text-muted hover:text-ink"}`}
                >
                  {s}
                  {s === currentSession && <span className="ml-1 text-[9px] uppercase tracking-wider opacity-70">now</span>}
                </button>
              ))}
            </div>
          )}
          <label className="relative">
            <span className="sr-only">Find a member</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a member…"
              className="w-48 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-ink placeholder:text-subtle outline-none transition focus:w-60 focus:border-accent/50"
            />
          </label>
        </div>
      </div>

      <motion.div layout className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <AnimatePresence mode="popLayout">
          {list.map((m, i) => (
            <MemberCard key={`${session}-${m.id}`} m={m} i={i} wins={winsFor(m.name)} onOpen={() => setOpen(m)} />
          ))}
          {isCurrent && !q && (
            <motion.a
              layout
              key={`${session}-${group}-join`}
              href={site.socials.instagram.href}
              target="_blank"
              rel="noreferrer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="group grid aspect-[4/5] place-items-center rounded-3xl border border-dashed border-white/15 p-6 text-center transition-colors hover:border-accent/60 hover:bg-accent/5"
            >
              <div>
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 font-mono text-xl text-accent transition-transform group-hover:scale-110">+</div>
                <div className="mt-4 font-display text-lg font-semibold">Your card here?</div>
                <div className="mt-1 text-xs text-muted">Recruitments open each session. Follow us to catch the next call.</div>
              </div>
            </motion.a>
          )}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="mt-6 text-center text-sm text-subtle">No one matches “{q}”.</p>}
      </>
      )}
      </div>

      <AnimatePresence>
        {open && <MemberModal m={open} items={achievementsOf(open.name, achievements)} current={currentSession} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </section>
  );
}
