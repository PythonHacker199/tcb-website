"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  deleteItem,
  importExternalPhotos,
  logout,
  moveEvent,
  saveItem,
  saveSettings,
  type ActionResult,
} from "@/app/admin/actions";
import { categoryLabels, compareSessionsDesc, groupLabels, lpaText, positionText, sortMembers, sortTenures, tenurePending } from "@/lib/content/derive";
import type { Achievement, AchievementCategory, ClubEvent, Content, Member, Settings, Tenure } from "@/lib/content/types";
import Avatar from "../ui/Avatar";
import { Logo } from "../ui/Icons";
import { ConfirmDelete, Drawer, Field, inputCls, PhotoInput, Select, Text, TextArea } from "./fields";

type Tab = "members" | "achievements" | "history" | "events" | "settings";
type Notify = (r: ActionResult) => void;
type Form = Record<string, unknown>;

/* ───────────────────────── shared bits ───────────────────────── */

function useRunner(notify: Notify) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const exec = useCallback(
    (fn: () => Promise<ActionResult>, onOk?: () => void) =>
      start(async () => {
        const r = await fn();
        notify(r);
        if (r.ok) {
          onOk?.();
          router.refresh(); // the panel reads storage directly, so pull the saved copy
        }
      }),
    [notify, router],
  );
  return { pending, exec };
}

function useForm(initial: Form = {}) {
  const [form, setForm] = useState<Form>(initial);
  const set = useCallback((k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v })), []);
  return { form, set, setForm };
}

function Toolbar({ children, onAdd, addLabel }: { children?: ReactNode; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {children}
      {onAdd && (
        <button type="button" onClick={onAdd} className="btn-primary ml-auto !px-4 !py-2 text-sm">
          + {addLabel}
        </button>
      )}
    </div>
  );
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      className={`${inputCls} !w-full sm:!w-64`}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={placeholder}
    />
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-white/5 bg-white/[0.02] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-md px-2.5 py-1 text-xs transition ${value === o.value ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return (
    <div className="group flex items-center gap-4 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 transition hover:border-white/10 hover:bg-white/[0.04]">
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <div className="flex shrink-0 items-center gap-1">{actions}</div>
    </div>
  );
}

const EditBtn = ({ onClick, label = "Edit" }: { onClick: () => void; label?: string }) => (
  <button type="button" onClick={onClick} className="rounded-lg px-2.5 py-1.5 text-xs text-muted transition hover:bg-white/5 hover:text-ink">
    {label}
  </button>
);

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-white/10 px-6 py-12 text-center text-sm text-subtle">{children}</div>;
}

function DrawerFooter({ pending, onCancel, onSave }: { pending: boolean; onCancel: () => void; onSave: () => void }) {
  return (
    <>
      <button type="button" className="btn-ghost !px-4 !py-2 text-sm" onClick={onCancel}>
        Cancel
      </button>
      <button type="button" className="btn-primary !px-5 !py-2 text-sm" onClick={onSave} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
    </>
  );
}

/* ───────────────────────── members ───────────────────────── */

function MembersPanel({ members, currentSession, notify }: { members: Member[]; currentSession: string; notify: Notify }) {
  const { pending, exec } = useRunner(notify);
  const sessions = useMemo(() => [...new Set([currentSession, ...members.map((m) => m.session)])].sort(compareSessionsDesc), [members, currentSession]);
  const [session, setSession] = useState(currentSession);
  const [group, setGroup] = useState<"all" | Member["group"]>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const { form, set, setForm } = useForm();

  const list = sortMembers(members).filter(
    (m) =>
      (session === "all" || m.session === session) &&
      (group === "all" || m.group === group) &&
      (!q || `${m.name} ${m.role}`.toLowerCase().includes(q.toLowerCase())),
  );

  const edit = (m?: Partial<Member>) => {
    setForm({ group: "member", role: "Member", session: session === "all" ? currentSession : session, ...m });
    setOpen(true);
  };

  return (
    <>
      <Toolbar onAdd={() => edit()} addLabel="Add member">
        <Search value={q} onChange={setQ} placeholder="Search name or role" />
        <select className={`${inputCls} !w-auto`} value={session} onChange={(e) => setSession(e.target.value)} aria-label="Session">
          <option value="all" className="bg-surface">All sessions</option>
          {sessions.map((s) => (
            <option key={s} value={s} className="bg-surface">
              {s}{s === currentSession ? " (current)" : " (alumni)"}
            </option>
          ))}
        </select>
        <Chips
          value={group}
          onChange={setGroup}
          options={[{ value: "all", label: "All" }, { value: "core", label: "Core" }, { value: "exec", label: "Execs" }, { value: "member", label: "Members" }]}
        />
      </Toolbar>

      <p className="mb-3 text-xs text-subtle">{list.length} {list.length === 1 ? "person" : "people"}</p>
      <div className="space-y-2">
        {list.length === 0 && <Empty>No members here yet. Add the first one.</Empty>}
        {list.map((m) => (
          <Row
            key={m.id}
            actions={
              <>
                <EditBtn onClick={() => edit(m)} />
                {m.session !== currentSession && (
                  <EditBtn label={`Copy to ${currentSession}`} onClick={() => edit({ ...m, id: undefined, session: currentSession })} />
                )}
                <ConfirmDelete disabled={pending} onConfirm={() => exec(() => deleteItem("members", m.id))} />
              </>
            }
          >
            <Avatar name={m.name} src={m.photo} className="h-10 w-10 shrink-0 text-[9px]" rounded="rounded-lg" />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{m.name}</div>
              <div className="truncate text-xs text-subtle">
                {m.role} · {groupLabels[m.group]} · {m.session}
                {m.session !== currentSession && <span className="ml-1.5 rounded bg-white/5 px-1.5 py-px text-[10px] text-muted">alumni</span>}
              </div>
            </div>
          </Row>
        ))}
      </div>

      <Drawer
        open={open}
        title={form.id ? "Edit member" : "New member"}
        onClose={() => setOpen(false)}
        footer={<DrawerFooter pending={pending} onCancel={() => setOpen(false)} onSave={() => exec(() => saveItem("members", form), () => setOpen(false))} />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Text form={form} set={set} name="name" label="Full name" required />
          <Text form={form} set={set} name="role" label="Role" placeholder="Tech Lead" required />
          <Select form={form} set={set} name="group" label="Group" options={[{ value: "core", label: "Core Team" }, { value: "exec", label: "Executive" }, { value: "member", label: "Member" }]} />
          <Text form={form} set={set} name="session" label="Session" placeholder="2025-26" hint="Past sessions show as alumni." required />
          <PhotoInput form={form} set={set} name="photo" label="Photo" folder="members" previewName={(form.name as string) ?? ""} />
          <Text form={form} set={set} name="github" label="GitHub" placeholder="username or link" />
          <Text form={form} set={set} name="linkedin" label="LinkedIn" placeholder="username or link" />
          <Text form={form} set={set} name="order" label="Order" type="number" hint="Lower numbers show first." />
          <TextArea form={form} set={set} name="bio" label="Short bio" placeholder="One or two lines (optional)" />
        </div>
      </Drawer>
    </>
  );
}

/* ───────────────────────── achievements ───────────────────────── */

const categoryOptions = (Object.keys(categoryLabels) as AchievementCategory[]).map((value) => ({ value, label: categoryLabels[value] }));

function AchievementsPanel({ achievements, members, notify }: { achievements: Achievement[]; members: Member[]; notify: Notify }) {
  const { pending, exec } = useRunner(notify);
  const [cat, setCat] = useState<"all" | AchievementCategory>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const { form, set, setForm } = useForm();
  const names = useMemo(() => [...new Set(members.map((m) => m.name))].sort(), [members]);

  const list = achievements
    .filter((a) => (cat === "all" || a.category === cat) && (!q || `${a.name} ${a.title} ${a.org ?? ""}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.year ?? "").localeCompare(a.year ?? "") || a.name.localeCompare(b.name));

  const edit = (a?: Achievement) => {
    setForm({ category: cat === "all" ? "hackathon" : cat, ...a });
    setOpen(true);
  };
  const isPlacement = form.category === "placement";

  return (
    <>
      <Toolbar onAdd={() => edit()} addLabel="Add achievement">
        <Search value={q} onChange={setQ} placeholder="Search name, title or org" />
        <Chips value={cat} onChange={setCat} options={[{ value: "all", label: "All" }, ...categoryOptions]} />
      </Toolbar>
      <p className="mb-3 text-xs text-subtle">{list.length} entries · shown on the Team cards</p>
      <div className="space-y-2">
        {list.length === 0 && <Empty>No achievements in this category yet.</Empty>}
        {list.map((a) => (
          <Row
            key={a.id}
            actions={
              <>
                <EditBtn onClick={() => edit(a)} />
                <ConfirmDelete disabled={pending} onConfirm={() => exec(() => deleteItem("achievements", a.id))} />
              </>
            }
          >
            <span className="w-24 shrink-0 rounded-md bg-azure/60 px-2 py-1 text-center text-[10px] font-medium uppercase tracking-wider text-accent">
              {categoryLabels[a.category]}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{a.name}</div>
              <div className="truncate text-xs text-subtle">
                {[a.title, a.org, a.category === "placement" ? lpaText(a) : positionText(a.position), a.year].filter(Boolean).join(" · ")}
              </div>
            </div>
          </Row>
        ))}
      </div>

      <Drawer
        open={open}
        title={form.id ? "Edit achievement" : "New achievement"}
        onClose={() => setOpen(false)}
        footer={<DrawerFooter pending={pending} onCancel={() => setOpen(false)} onSave={() => exec(() => saveItem("achievements", form), () => setOpen(false))} />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Member name *" hint="Pick from the roster or type any name (alumni too).">
            <input className={inputCls} list="tcb-member-names" value={(form.name as string) ?? ""} onChange={(e) => set("name", e.target.value)} />
            <datalist id="tcb-member-names">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </Field>
          <Select form={form} set={set} name="category" label="Category" options={categoryOptions} />
          <Text form={form} set={set} name="title" label={isPlacement ? "Job title" : "Result"} placeholder={isPlacement ? "Software Engineer" : "Winner"} required />
          <Text form={form} set={set} name="org" label={isPlacement ? "Company" : "Event / hackathon"} placeholder={isPlacement ? "Google" : "Smart India Hackathon"} />
          {isPlacement ? (
            <>
              <Text form={form} set={set} name="lpa" label="Package (LPA)" type="number" hint="Used to rank placements." />
              <Text form={form} set={set} name="lpaLabel" label="Display as" placeholder="50+" hint="Optional, e.g. 50+" />
            </>
          ) : (
            <Select
              form={form}
              set={set}
              name="position"
              label="Position"
              options={[{ value: "", label: "None / participant" }, { value: "1", label: "1st" }, { value: "2", label: "2nd" }, { value: "3", label: "3rd" }]}
            />
          )}
          <Text form={form} set={set} name="year" label="Year" placeholder="2025" />
          <TextArea form={form} set={set} name="note" label="Note" placeholder="Anything worth adding (optional)" />
        </div>
      </Drawer>
    </>
  );
}

/* ───────────────────────── history ───────────────────────── */

function HistoryPanel({ tenures, notify }: { tenures: Tenure[]; notify: Notify }) {
  const { pending, exec } = useRunner(notify);
  const [open, setOpen] = useState(false);
  const { form, set, setForm } = useForm();
  const edit = (t?: Tenure) => {
    setForm(t ? { ...t, teachersInCharge: (t.teachersInCharge ?? []).join(", ") } : {});
    setOpen(true);
  };

  return (
    <>
      <Toolbar onAdd={() => edit()} addLabel="Add session" />
      <div className="space-y-2">
        {sortTenures(tenures).map((t) => (
          <Row
            key={t.id}
            actions={
              <>
                <EditBtn onClick={() => edit(t)} />
                <ConfirmDelete disabled={pending} onConfirm={() => exec(() => deleteItem("tenures", t.id))} />
              </>
            }
          >
            <span className="w-20 shrink-0 font-mono text-sm text-accent">{t.session}</span>
            <div className="min-w-0 text-xs text-muted">
              {tenurePending(t) ? (
                <span className="text-gold">Details missing: shown as “not yet committed” on the site</span>
              ) : (
                <>
                  <div className="truncate">President: <span className="text-ink">{t.president ?? "—"}</span> · VP: <span className="text-ink">{t.vicePresident ?? "—"}</span></div>
                  <div className="truncate">Teacher-in-charge: {t.teachersInCharge?.length ? t.teachersInCharge.join(", ") : "—"}</div>
                </>
              )}
            </div>
          </Row>
        ))}
      </div>
      <Drawer
        open={open}
        title={form.id ? `Edit ${form.session as string}` : "New session"}
        onClose={() => setOpen(false)}
        footer={<DrawerFooter pending={pending} onCancel={() => setOpen(false)} onSave={() => exec(() => saveItem("tenures", form), () => setOpen(false))} />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Text form={form} set={set} name="session" label="Session" placeholder="2024-25" required />
          <div />
          <Text form={form} set={set} name="president" label="President" />
          <Text form={form} set={set} name="vicePresident" label="Vice President" />
          <Text form={form} set={set} name="teachersInCharge" label="Teachers-in-charge" placeholder="Prof. A, Prof. B" hint="Separate names with commas." wide />
          <TextArea form={form} set={set} name="highlight" label="Highlight of the year" placeholder="What this session will be remembered for" />
        </div>
      </Drawer>
    </>
  );
}

/* ───────────────────────── events ───────────────────────── */

function EventsPanel({ events, notify }: { events: ClubEvent[]; notify: Notify }) {
  const { pending, exec } = useRunner(notify);
  const [open, setOpen] = useState(false);
  const { form, set, setForm } = useForm();
  const stats = ((form.stats as { label: string; value: string }[] | undefined) ?? [])
    .concat(Array.from({ length: 3 }, () => ({ label: "", value: "" })))
    .slice(0, 3);
  const setStat = (i: number, k: "label" | "value", v: string) => set("stats", stats.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  const edit = (e?: ClubEvent) => {
    setForm(e ? { ...e } : { year: String(new Date().getFullYear()) });
    setOpen(true);
  };

  return (
    <>
      <Toolbar onAdd={() => edit()} addLabel="Add event" />
      <p className="mb-3 text-xs text-subtle">Order = order of checkpoints on the race track (first = start line).</p>
      <div className="space-y-2">
        {events.map((e, i) => (
          <Row
            key={e.id}
            actions={
              <>
                <EditBtn label="↑" onClick={() => exec(() => moveEvent(e.id, -1))} />
                <EditBtn label="↓" onClick={() => exec(() => moveEvent(e.id, 1))} />
                <EditBtn onClick={() => edit(e)} />
                <ConfirmDelete disabled={pending} onConfirm={() => exec(() => deleteItem("events", e.id))} />
              </>
            }
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-azure/60 font-mono text-xs text-accent">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">
                {e.title} {e.upcoming && <span className="ml-1 rounded bg-accent/10 px-1.5 py-px text-[10px] text-accent">upcoming</span>}
              </div>
              <div className="truncate text-xs text-subtle">{e.date} · {e.stats.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(" · ")}</div>
            </div>
          </Row>
        ))}
      </div>
      <Drawer
        open={open}
        title={form.id ? "Edit event" : "New event"}
        onClose={() => setOpen(false)}
        footer={<DrawerFooter pending={pending} onCancel={() => setOpen(false)} onSave={() => exec(() => saveItem("events", { ...form, stats }), () => setOpen(false))} />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Text form={form} set={set} name="title" label="Title" required />
          <Text form={form} set={set} name="date" label="Date" placeholder="March 2026" required />
          <Text form={form} set={set} name="year" label="Year" placeholder="2026" />
          <Field label="Status">
            <span className="flex h-[38px] items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={Boolean(form.upcoming)} onChange={(e) => set("upcoming", e.target.checked)} className="accent-[#13cdce]" />
              Upcoming event
            </span>
          </Field>
          <TextArea form={form} set={set} name="description" label="Description *" />
          <PhotoInput form={form} set={set} name="image" label="Cover image" folder="events" previewName={(form.title as string) ?? ""} />
          <Field label="Highlight numbers (up to 3)" wide>
            <div className="space-y-2">
              {stats.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_1.4fr] gap-2">
                  <input className={inputCls} placeholder="800+" value={s.value} onChange={(e) => setStat(i, "value", e.target.value)} aria-label="Number" />
                  <input className={inputCls} placeholder="Participants" value={s.label} onChange={(e) => setStat(i, "label", e.target.value)} aria-label="Label" />
                </div>
              ))}
            </div>
          </Field>
        </div>
      </Drawer>
    </>
  );
}

/* ───────────────────────── settings ───────────────────────── */

type StatRow = { value: number | string; prefix?: string; suffix?: string; label: string; sub?: string };

function SettingsPanel({ settings, notify }: { settings: Settings; notify: Notify }) {
  const { pending, exec } = useRunner(notify);
  const [session, setSession] = useState(settings.currentSession);
  const [stats, setStats] = useState<StatRow[]>(() =>
    (settings.stats as StatRow[]).concat(Array.from({ length: 4 }, () => ({ value: "", label: "" }))).slice(0, 4),
  );
  const setStat = (i: number, k: keyof StatRow, v: string) => setStats((list) => list.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6">
        <h3 className="font-display text-lg font-semibold">Current session</h3>
        <p className="mt-1 text-sm text-subtle">Members from other sessions show as alumni. Change this when the new team takes over.</p>
        <input className={`${inputCls} mt-4 !w-40`} value={session} onChange={(e) => setSession(e.target.value)} placeholder="2026-27" aria-label="Current session" />
      </section>

      <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6">
        <h3 className="font-display text-lg font-semibold">Headline numbers</h3>
        <p className="mt-1 text-sm text-subtle">The four counters in the “Who we are” section.</p>
        <div className="mt-4 space-y-2">
          <div className="hidden grid-cols-[80px_60px_60px_1fr_1fr] gap-2 px-1 text-[11px] text-subtle sm:grid">
            <span>Number</span><span>Prefix</span><span>Suffix</span><span>Label</span><span>Small text</span>
          </div>
          {stats.map((s, i) => (
            <div key={i} className="grid grid-cols-3 gap-2 sm:grid-cols-[80px_60px_60px_1fr_1fr]">
              <input className={inputCls} value={s.value} onChange={(e) => setStat(i, "value", e.target.value)} aria-label="Number" />
              <input className={inputCls} value={s.prefix ?? ""} onChange={(e) => setStat(i, "prefix", e.target.value)} placeholder="₹" aria-label="Prefix" />
              <input className={inputCls} value={s.suffix ?? ""} onChange={(e) => setStat(i, "suffix", e.target.value)} placeholder="+" aria-label="Suffix" />
              <input className={`${inputCls} col-span-3 sm:col-span-1`} value={s.label} onChange={(e) => setStat(i, "label", e.target.value)} placeholder="Label" aria-label="Label" />
              <input className={`${inputCls} col-span-3 sm:col-span-1`} value={s.sub ?? ""} onChange={(e) => setStat(i, "sub", e.target.value)} placeholder="Small text" aria-label="Small text" />
            </div>
          ))}
        </div>
      </section>

      <button type="button" className="btn-primary" disabled={pending} onClick={() => exec(() => saveSettings({ currentSession: session, stats }))}>
        {pending ? "Saving…" : "Save settings"}
      </button>

      <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6">
        <h3 className="font-display text-lg font-semibold">Photos from other websites</h3>
        <p className="mt-1 text-sm text-subtle">
          Some photos still load from the old club website. Copy them into this site&apos;s own storage so they keep working
          if that site is taken down. Safe to run more than once.
        </p>
        <button type="button" className="btn-ghost mt-4 !py-2 text-sm" disabled={pending} onClick={() => exec(() => importExternalPhotos())}>
          {pending ? "Working…" : "Copy photos into storage"}
        </button>
      </section>
    </div>
  );
}

/* ───────────────────────── shell ───────────────────────── */

export default function Dashboard({ content, storageReady }: { content: Content; storageReady: boolean }) {
  const [tab, setTab] = useState<Tab>("members");
  const [toast, setToast] = useState<{ ok: boolean; text: string; id: number } | null>(null);

  const notify = useCallback<Notify>((r) => {
    const t = { ok: r.ok, text: r.ok ? r.message ?? "Saved." : r.error, id: Date.now() };
    setToast(t);
    setTimeout(() => setToast((cur) => (cur?.id === t.id ? null : cur)), 3500);
  }, []);

  const tabs: { id: Tab; label: string; count?: number; hint: string }[] = [
    { id: "members", label: "Members", count: content.members.length, hint: "Current team and alumni, by session" },
    { id: "achievements", label: "Achievements", count: content.achievements.length, hint: "Placements, hackathons and podiums" },
    { id: "history", label: "Club history", count: content.tenures.length, hint: "Presidents, VPs and teachers-in-charge" },
    { id: "events", label: "Events", count: content.events.length, hint: "Checkpoints on the race track" },
    { id: "settings", label: "Settings", hint: "Session, counters and photo storage" },
  ];
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];

  return (
    <div className="min-h-svh bg-canvas">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 sm:px-8">
          <Logo />
          <span className="rounded-md bg-azure px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-accent">Admin</span>
          <div className="ml-auto flex items-center gap-2">
            <a href="/" target="_blank" rel="noreferrer" className="btn-ghost !px-3.5 !py-1.5 text-sm">View site ↗</a>
            <form action={logout}>
              <button type="submit" className="rounded-full px-3.5 py-1.5 text-sm text-muted transition hover:text-ink">Log out</button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                tab === t.id ? "bg-azure/70 text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink"
              }`}
            >
              {t.label}
              {t.count !== undefined && <span className={`font-mono text-[11px] ${tab === t.id ? "text-accent" : "text-subtle"}`}>{t.count}</span>}
            </button>
          ))}
        </nav>

        <main>
          {!storageReady && (
            <div className="mb-6 rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 text-sm text-gold">
              Storage isn&apos;t connected (BLOB_READ_WRITE_TOKEN missing), so changes can&apos;t be saved.
            </div>
          )}
          <div className="mb-6">
            <h1 className="font-display text-2xl font-semibold tracking-tight">{active.label}</h1>
            <p className="mt-1 text-sm text-subtle">{active.hint}</p>
          </div>
          {tab === "members" && <MembersPanel members={content.members} currentSession={content.settings.currentSession} notify={notify} />}
          {tab === "achievements" && <AchievementsPanel achievements={content.achievements} members={content.members} notify={notify} />}
          {tab === "history" && <HistoryPanel tenures={content.tenures} notify={notify} />}
          {tab === "events" && <EventsPanel events={content.events} notify={notify} />}
          {tab === "settings" && <SettingsPanel key={JSON.stringify(content.settings)} settings={content.settings} notify={notify} />}
        </main>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className={`fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl border px-4 py-2.5 text-sm shadow-2xl backdrop-blur-xl ${
              toast.ok ? "border-accent/30 bg-azure/90 text-ink" : "border-danger/40 bg-[#2a1416]/95 text-[#ffb4b6]"
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
