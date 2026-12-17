/** Pure helpers shared by the public sections and the admin panel. */

import type { Achievement, AchievementCategory, Member, MemberGroup, Tenure } from "./types";

export const groupLabels: Record<MemberGroup, string> = {
  core: "Core Team",
  exec: "Executives",
  member: "Members",
};
export const groupOrder: MemberGroup[] = ["core", "exec", "member"];

export const categoryLabels: Record<AchievementCategory, string> = {
  placement: "Placement",
  hackathon: "Hackathon",
  competition: "Competition",
  event: "Event podium",
  other: "Other",
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** "2025-26" > "2024-25"; anything unparsable sorts last. */
export function compareSessionsDesc(a: string, b: string) {
  const ya = parseInt(a, 10) || 0;
  const yb = parseInt(b, 10) || 0;
  return yb - ya || b.localeCompare(a);
}

export function sessionsOf(members: Member[], current: string): string[] {
  const set = new Set(members.map((m) => m.session));
  set.add(current);
  return [...set].sort(compareSessionsDesc);
}

export function sortMembers(list: Member[]): Member[] {
  return [...list].sort(
    (a, b) =>
      groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group) ||
      (a.order ?? 999) - (b.order ?? 999) ||
      a.name.localeCompare(b.name),
  );
}

/** Roster entry for a name, preferring the most recent session (photo, role, alumni status). */
export function findMember(name: string, members: Member[]): Member | undefined {
  const key = norm(name);
  return members
    .filter((m) => norm(m.name) === key)
    .sort((a, b) => compareSessionsDesc(a.session, b.session))[0];
}

export function achievementsOf(name: string, achievements: Achievement[]): Achievement[] {
  const key = norm(name);
  return achievements.filter((a) => norm(a.name) === key);
}

export function lpaText(a: Achievement) {
  if (a.lpaLabel) return `${a.lpaLabel} LPA`;
  if (typeof a.lpa === "number") return `${a.lpa} LPA`;
  return "";
}

export function positionText(p?: number) {
  return p === 1 ? "1st" : p === 2 ? "2nd" : p === 3 ? "3rd" : p ? `${p}th` : "";
}

/** Ranked entries for one category. */
export function rankAchievements(list: Achievement[], category: AchievementCategory): Achievement[] {
  const items = list.filter((a) => a.category === category);
  if (category === "placement") {
    return items.sort((a, b) => (b.lpa ?? 0) - (a.lpa ?? 0) || a.name.localeCompare(b.name));
  }
  return items.sort(
    (a, b) =>
      (a.position ?? 99) - (b.position ?? 99) ||
      (parseInt(b.year ?? "0", 10) || 0) - (parseInt(a.year ?? "0", 10) || 0) ||
      a.name.localeCompare(b.name),
  );
}

export type Achiever = {
  name: string;
  total: number;
  byCategory: Partial<Record<AchievementCategory, number>>;
  bestLpa?: Achievement;
  podiums: number;
  points: number;
  items: Achievement[];
};

/**
 * Leaderboard points for one achievement. Placements score 10 + LPA, podium finishes
 * 15 / 10 / 6, an unranked hackathon win 8, anything else 4 (other: 3).
 */
export function pointsFor(a: Achievement): number {
  if (a.category === "placement") return 10 + Math.round(a.lpa ?? 0);
  if (a.position && a.position <= 3) return [15, 10, 6][a.position - 1];
  if (a.category === "hackathon") return 8;
  return a.category === "other" ? 3 : 4;
}

export const pointsLegend = "Score = 10 + LPA per placement · 15 / 10 / 6 for 1st / 2nd / 3rd · 8 per hackathon win · 3–4 for other entries";

/** Overall standings by points, then best placement, then number of achievements. */
export function topAchievers(list: Achievement[]): Achiever[] {
  const map = new Map<string, Achiever>();
  for (const a of list) {
    const key = norm(a.name);
    const row = map.get(key) ?? { name: a.name, total: 0, byCategory: {}, podiums: 0, points: 0, items: [] };
    row.total++;
    row.points += pointsFor(a);
    row.items.push(a);
    row.byCategory[a.category] = (row.byCategory[a.category] ?? 0) + 1;
    if (a.category === "placement" && (a.lpa ?? 0) > (row.bestLpa?.lpa ?? -1)) row.bestLpa = a;
    if (a.position && a.position <= 3) row.podiums++;
    map.set(key, row);
  }
  return [...map.values()].sort(
    (a, b) =>
      b.points - a.points ||
      (b.bestLpa?.lpa ?? 0) - (a.bestLpa?.lpa ?? 0) ||
      b.total - a.total ||
      a.name.localeCompare(b.name),
  );
}

export function yearsOf(list: Achievement[]): string[] {
  return [...new Set(list.map((a) => a.year).filter((y): y is string => Boolean(y)))].sort((a, b) => b.localeCompare(a));
}

export function sortTenures(list: Tenure[]): Tenure[] {
  return [...list].sort((a, b) => compareSessionsDesc(a.session, b.session));
}

export const tenurePending = (t: Tenure) => !t.president && !t.vicePresident;

/** Where checkpoint i sits on the race lap (0 = start line, 1 = finish). */
export const checkpointU = (i: number, n: number) => 0.1 + (i * 0.8) / Math.max(n - 1, 1);

/** Events Grand Prix colours: past events in brand cyan, upcoming ones in a calmer steel blue. */
export const eventColor = (upcoming?: boolean) => (upcoming ? "#b3a4db" : "#3b7be3");
