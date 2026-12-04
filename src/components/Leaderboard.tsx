"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  categoryLabels,
  findMember,
  lpaText,
  pointsLegend,
  positionText,
  rankAchievements,
  topAchievers,
  yearsOf,
  type Achiever,
} from "@/lib/content/derive";
import type { Achievement, AchievementCategory, Member } from "@/lib/content/types";
import Avatar from "./ui/Avatar";
import { spot } from "./ui/Reveal";
import SectionHeading from "./ui/SectionHeading";

type Tab = "overall" | AchievementCategory;
const medal = ["var(--color-gold)", "var(--color-silver)", "var(--color-bronze)"];
const allCategories: AchievementCategory[] = ["placement", "hackathon", "competition", "event", "other"];

/** One shared row model so every tab renders through the same podium + table. */
type Row = {
  key: string;
  name: string;
  headline: string;
  detail: string;
  value: string;
  score: number;
  achiever?: Achiever;
};

function achieverRow(a: Achiever): Row {
  const parts = allCategories
    .filter((c) => a.byCategory[c])
    .map((c) => `${a.byCategory[c]} ${categoryLabels[c].toLowerCase()}${(a.byCategory[c] ?? 0) > 1 && c !== "other" ? "s" : ""}`);
  return {
    key: a.name,
    name: a.name,
    headline: a.bestLpa ? `${a.bestLpa.org ?? a.bestLpa.title} · ${lpaText(a.bestLpa)}` : a.items[0]?.title ?? "",
    detail: parts.join(" · "),
    value: `${a.points} pts`,
    score: a.points,
    achiever: a,
  };
}

function achievementRow(a: Achievement): Row {
  const placement = a.category === "placement";
  return {
    key: a.id,
    name: a.name,
    headline: placement ? a.org ?? a.title : a.title,
    detail: [placement ? a.title : a.org, a.year, a.note].filter(Boolean).join(" · "),
    value: placement ? lpaText(a) : positionText(a.position) || a.year || "",
    score: placement ? a.lpa ?? 0 : a.position ? 4 - Math.min(a.position, 3) : 0,
  };
}

function Spotlight({ row, rank, photo, delay }: { row: Row; rank: number; photo?: string; delay: number }) {
  const c = medal[rank - 1];
  const first = rank === 1;
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      onPointerMove={spot}
      className={`glass spotlight relative flex items-center gap-4 overflow-hidden rounded-3xl px-4 py-4 text-left sm:flex-col sm:gap-0 sm:px-5 sm:pb-6 sm:text-center ${
        first ? "order-first sm:order-none sm:-mt-6 sm:pt-10" : "sm:pt-7"
      }`}
      style={{ boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.06), 0 30px 60px -40px ${c}` }}
    >
      <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: c }} />
      <div className="absolute right-4 top-3 hidden font-display text-6xl font-bold leading-none text-white/[0.04] sm:block">{rank}</div>
      <div className="relative shrink-0">
        <Avatar name={row.name} src={photo} className={`h-14 w-14 text-[10px] ${first ? "sm:h-24 sm:w-24" : "sm:h-20 sm:w-20"} sm:text-xs`} rounded="rounded-full" />
        <span
          className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-surface font-display text-xs font-bold text-[#121212] sm:h-8 sm:w-8 sm:text-sm"
          style={{ background: c }}
        >
          {rank}
        </span>
      </div>
      <div className="min-w-0 flex-1 sm:flex sm:flex-col sm:items-center">
        <div className="truncate font-display text-base font-semibold leading-tight sm:mt-4 sm:text-lg">{row.name}</div>
        <div className="mt-0.5 truncate text-xs text-muted sm:mt-1 sm:text-sm">{row.headline}</div>
        {row.detail && <div className="hidden text-[11px] text-subtle sm:mt-3 sm:line-clamp-2">{row.detail}</div>}
      </div>
      <div className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-sm sm:mt-4" style={{ color: c }}>
        {row.value}
      </div>
    </motion.div>
  );
}

function TableRow({ row, rank, photo, max, open, onToggle }: {
  row: Row; rank: number; photo?: string; max: number; open: boolean; onToggle?: () => void;
}) {
  const expandable = Boolean(row.achiever && onToggle);
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
      <div
        role={expandable ? "button" : undefined}
        tabIndex={expandable ? 0 : undefined}
        aria-expanded={expandable ? open : undefined}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (expandable && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onToggle?.();
          }
        }}
        className={`grid grid-cols-[2.25rem_2.5rem_1fr_auto] items-center gap-3 px-4 py-3 transition-colors sm:grid-cols-[2.75rem_2.75rem_1fr_10rem_6.5rem] sm:gap-4 ${
          expandable ? "cursor-pointer hover:bg-white/[0.03]" : ""
        } ${open ? "bg-white/[0.03]" : ""}`}
      >
        <span className="font-mono text-sm" style={{ color: rank <= 3 ? medal[rank - 1] : "var(--color-subtle)" }}>
          {String(rank).padStart(2, "0")}
        </span>
        <Avatar name={row.name} src={photo} className="h-10 w-10 text-[9px]" rounded="rounded-xl" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{row.name}</div>
          <div className="truncate text-xs text-muted">
            {row.headline}
            {row.detail && <span className="text-subtle"> · {row.detail}</span>}
          </div>
        </div>
        <div className="hidden sm:block">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-azure-2 to-accent"
              initial={{ width: 0 }}
              animate={{ width: `${max ? Math.max((row.score / max) * 100, 4) : 0}%` }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
        <span className="text-right font-mono text-sm text-accent">{row.value}</span>
      </div>
      <AnimatePresence initial={false}>
        {open && row.achiever && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="grid gap-2 overflow-hidden px-4 pb-4 pt-1 sm:grid-cols-2 sm:pl-[7.5rem]"
          >
            {row.achiever.items.map((a) => (
              <li key={a.id} className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                <div className="text-sm">
                  {a.title}
                  {a.org && <span className="text-muted"> · {a.org}</span>}
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-wider text-subtle">
                  {[categoryLabels[a.category], a.category === "placement" ? lpaText(a) : positionText(a.position), a.year].filter(Boolean).join(" · ")}
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export default function Leaderboard({ achievements, members }: { achievements: Achievement[]; members: Member[] }) {
  const [tab, setTab] = useState<Tab>("overall");
  const [year, setYear] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const tabs = useMemo<{ id: Tab; label: string; count: number }[]>(
    () => [
      { id: "overall", label: "Overall", count: new Set(achievements.map((a) => a.name.toLowerCase())).size },
      ...allCategories
        .map((c) => ({ id: c as Tab, label: categoryLabels[c], count: achievements.filter((a) => a.category === c).length }))
        .filter((t) => t.count > 0),
    ],
    [achievements],
  );
  const years = useMemo(() => yearsOf(achievements), [achievements]);

  const rows = useMemo(() => {
    const scoped = year === "all" ? achievements : achievements.filter((a) => a.year === year);
    return tab === "overall" ? topAchievers(scoped).map(achieverRow) : rankAchievements(scoped, tab).map(achievementRow);
  }, [achievements, tab, year]);

  const photoOf = (name: string) => findMember(name, members)?.photo;
  const needle = q.trim().toLowerCase();
  const ranked = rows.map((row, i) => ({ row, rank: i + 1 }));
  const shown = needle ? ranked.filter(({ row }) => `${row.name} ${row.headline} ${row.detail}`.toLowerCase().includes(needle)) : ranked;
  const podium = needle ? [] : shown.slice(0, 3);
  const rest = needle ? shown : shown.slice(3);
  const max = Math.max(...rows.map((r) => r.score), 0);

  return (
    <section id="leaderboard" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-36">
      <SectionHeading
        eyebrow="Sector 06 · Hall of Stars"
        cmd="sort --by=wins --desc"
        align="center"
        title={
          <>
            Where TCB <span className="text-gradient">ranks its best.</span>
          </>
        }
        sub="Placements, hackathon wins and event podiums, ranked. Updated by the core team as results come in."
      />

      <div className="mb-12 flex flex-col items-center gap-4">
        <div className="glass flex max-w-full gap-1 overflow-x-auto rounded-full p-1 text-sm [scrollbar-width:none]" role="tablist" aria-label="Leaderboard category">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setOpen(null);
              }}
              className={`relative shrink-0 rounded-full px-4 py-1.5 transition-colors ${tab === t.id ? "text-[#04191f]" : "text-muted hover:text-ink"}`}
            >
              {tab === t.id && <motion.span layoutId="lb-pill" className="absolute inset-0 rounded-full bg-accent" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">
                {t.label} <span className="font-mono text-[10px] opacity-60">{t.count}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {years.length > 1 && (
            <label className="relative">
              <span className="sr-only">Year</span>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="appearance-none rounded-full border border-white/10 bg-white/[0.03] py-2 pl-4 pr-9 font-mono text-xs text-ink outline-none transition focus:border-accent/50"
              >
                <option value="all" className="bg-surface">All years</option>
                {years.map((y) => (
                  <option key={y} value={y} className="bg-surface">{y}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] text-subtle">▾</span>
            </label>
          )}
          <label>
            <span className="sr-only">Search the leaderboard</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or company…"
              className="w-56 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-accent/50"
            />
          </label>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={`${tab}-${year}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          {rows.length === 0 ? (
            <p className="py-16 text-center text-sm text-subtle">Nothing here yet for {year === "all" ? "this category" : year}.</p>
          ) : (
            <>
              {podium.length > 0 && (
                <div className="mx-auto mb-10 grid max-w-4xl gap-4 sm:grid-cols-3 sm:items-end">
                  {[1, 0, 2].map((i, k) =>
                    podium[i] ? <Spotlight key={podium[i].row.key} row={podium[i].row} rank={podium[i].rank} photo={photoOf(podium[i].row.name)} delay={k * 0.08} /> : null,
                  )}
                </div>
              )}

              {rest.length > 0 && (
                <div className="glass mx-auto max-w-4xl overflow-hidden rounded-3xl">
                  <div className="grid grid-cols-[2.25rem_2.5rem_1fr_auto] gap-3 border-b border-white/5 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-subtle sm:grid-cols-[2.75rem_2.75rem_1fr_10rem_6.5rem] sm:gap-4">
                    <span>#</span>
                    <span />
                    <span>{tab === "overall" ? "Member" : tab === "placement" ? "Member · company" : "Member · achievement"}</span>
                    <span className="hidden sm:block">{tab === "placement" ? "Package" : tab === "overall" ? "Score" : "Standing"}</span>
                    <span className="text-right">{tab === "overall" ? "Points" : tab === "placement" ? "LPA" : "Result"}</span>
                  </div>
                  <ul className="divide-y divide-white/5">
                    <AnimatePresence initial={false}>
                      {rest.map(({ row, rank }) => (
                        <TableRow
                          key={row.key}
                          row={row}
                          rank={rank}
                          photo={photoOf(row.name)}
                          max={max}
                          open={open === row.key}
                          onToggle={row.achiever ? () => setOpen((o) => (o === row.key ? null : row.key)) : undefined}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              )}
              {needle && shown.length === 0 && <p className="py-10 text-center text-sm text-subtle">No one matches “{q}”.</p>}
              {tab === "overall" && rows.length > 0 && (
                <p className="mx-auto mt-5 max-w-2xl text-center text-[11px] leading-relaxed text-subtle">
                  {pointsLegend}.{rest.length > 0 && " Tap a row to see every achievement."}
                </p>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
