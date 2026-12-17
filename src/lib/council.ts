import type { Member } from "./content/types";

/**
 * The Council: how the team maps onto the citadel. Each department has a place in the building:
 * the leadership in the spire, every department in its domain tower(s) of the ring, the
 * executives in the hall of the keep and the members at the harbour of the foundation. Derived
 * only from each member's role and group, never from invented data.
 */

export type Floor = "The Spire" | "The Towers" | "The Hall" | "The Harbour";

export type Department = {
  id: string;
  name: string;
  floor: Floor;
  /** Which parts of the 3D citadel light up: bits 0–7 the domain towers (site.ts order), 8 the
   *  spire crown, 9 the keep, 10 the foundation. */
  lights: number;
  /** One line describing the department's part of the building (no claims about people). */
  blurb: string;
};

export const CROWN = 1 << 8;
export const KEEP = 1 << 9;
export const FOUNDATION = 1 << 10;

export const DEPARTMENTS: Department[] = [
  { id: "leadership", name: "Leadership", floor: "The Spire", lights: CROWN, blurb: "The top of the spire: the club's president and vice president." },
  { id: "tech", name: "Tech", floor: "The Towers", lights: 0b1111, blurb: "The four tech towers: web, competitive programming, ML and blockchain." },
  { id: "events", name: "Events", floor: "The Towers", lights: 1 << 6, blurb: "The events tower: hackathons, workshops and everything on the calendar." },
  { id: "content", name: "Content", floor: "The Towers", lights: 1 << 5, blurb: "The content tower: the words behind every post, page and announcement." },
  { id: "graphics", name: "Graphics", floor: "The Towers", lights: 1 << 4, blurb: "The design tower: posters, brand and every visual the club puts out." },
  { id: "socials", name: "Socials", floor: "The Towers", lights: 1 << 7, blurb: "The signal tower: the club's social channels." },
  { id: "publicity", name: "Publicity", floor: "The Towers", lights: 1 << 7, blurb: "The signal tower: getting the word out on campus and beyond." },
  { id: "exec", name: "Executives", floor: "The Hall", lights: KEEP, blurb: "The hall of the keep: the executive team that runs the day to day." },
  { id: "member", name: "Members", floor: "The Harbour", lights: FOUNDATION, blurb: "The harbour at the foot of the citadel: the club's members." },
];

const ROLE_DEPT: [RegExp, string][] = [
  [/president/i, "leadership"],
  [/tech/i, "tech"],
  [/event/i, "events"],
  [/content/i, "content"],
  [/graphic|design/i, "graphics"],
  [/social/i, "socials"],
  [/publicity/i, "publicity"],
];

/** The department a member belongs to, from their role, else from their group. */
export function departmentOf(m: Pick<Member, "role" | "group">): Department {
  const hit = ROLE_DEPT.find(([re]) => re.test(m.role));
  const id = hit ? hit[1] : m.group === "member" ? "member" : m.group === "exec" ? "exec" : "leadership";
  return DEPARTMENTS.find((d) => d.id === id)!;
}

/** Leads first, then co-leads, then everyone else (stable). */
export function rankInDepartment(role: string) {
  if (/vice/i.test(role)) return 1;
  if (/president|^.*\blead\b/i.test(role) && !/co-?lead/i.test(role)) return 0;
  if (/co-?lead/i.test(role)) return 2;
  return 3;
}
