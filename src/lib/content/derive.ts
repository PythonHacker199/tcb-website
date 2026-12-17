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

export function sortTenures(list: Tenure[]): Tenure[] {
  return [...list].sort((a, b) => compareSessionsDesc(a.session, b.session));
}

export const tenurePending = (t: Tenure) => !t.president && !t.vicePresident;

/** Where checkpoint i sits on the race lap (0 = start line, 1 = finish). */
export const checkpointU = (i: number, n: number) => 0.1 + (i * 0.8) / Math.max(n - 1, 1);

/** Events Grand Prix colours: past events in brand cyan, upcoming ones in a calmer steel blue. */
export const eventColor = (upcoming?: boolean) => (upcoming ? "#b3a4db" : "#3b7be3");
