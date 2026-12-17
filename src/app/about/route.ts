import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { achievementsOf, sortMembers } from "@/lib/content/derive";
import { CONTENT_TAG, getContent } from "@/lib/content/get";
import type { Achievement, Content } from "@/lib/content/types";

/**
 * /about: The Origin Story. The page is a self-contained document (its own 3D scene, scroll
 * story and crew gallery) in origin-story.html next to this file. This route fills it with the
 * current crew, photos, wins and headline numbers from the admin panel, so it stays in step with
 * the home page. Cached like the home page: rebuilt when an admin saves.
 */

const TEMPLATE = join(process.cwd(), "src/app/about/origin-story.html");

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** 54 → "Fifty-four" (the gallery headline spells the crew size out). */
function words(n: number): string {
  if (n <= 0 || n >= 100) return String(n);
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10].toLowerCase()}` : "");
}

/** The card records the page understands: "<role> at <company>" or "Hackathon winner". */
function record(a: Achievement): string | null {
  if (a.category === "placement") return a.org ? `${a.title} at ${a.org}` : a.title;
  if (a.category === "hackathon" && (a.position === 1 || /winner/i.test(a.title))) return "Hackathon winner";
  return null;
}

/** JSON that is safe inside a <script> element. */
const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

function clubData({ settings, members, achievements }: Content) {
  const crew = sortMembers(members.filter((m) => m.session === settings.currentSession));
  const wins: Record<string, string[]> = {};
  const photos: Record<string, string> = {};
  for (const m of crew) {
    const list = [...new Set(achievementsOf(m.name, achievements).map(record).filter((r): r is string => Boolean(r)))];
    // jobs first, then wins, as on the cards
    list.sort((a, b) => Number(a === "Hackathon winner") - Number(b === "Hackathon winner"));
    if (list.length) wins[m.name] = list;
    if (m.photo) photos[m.name] = m.photo;
  }
  return {
    count: crew.length,
    session: settings.currentSession.replace("-", "–"),
    photos,
    club: {
      core: crew.filter((m) => m.group === "core").map((m) => [m.name, m.role]),
      execs: crew.filter((m) => m.group === "exec").map((m) => m.name),
      members: crew.filter((m) => m.group === "member").map((m) => m.name),
      wins,
      stats: settings.stats.map((s) => [`${s.prefix ?? ""}${s.value}${s.suffix ?? ""}`, s.label, s.sub ?? ""]),
    },
  };
}

async function renderPage(): Promise<string> {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG);
  const [template, content] = await Promise.all([readFile(TEMPLATE, "utf8"), getContent()]);
  const { count, session, photos, club } = clubData(content);
  return template
    .replace('<script type="application/json" id="club">null</script>', `<script type="application/json" id="club">${json(club)}</script>`)
    .replace('<script type="application/json" id="photos">{}</script>', `<script type="application/json" id="photos">${json(photos)}</script>`)
    .replaceAll("2025–26", session)
    .replace("Meet all 54,", `Meet all ${count},`)
    .replace("Fifty-four people.", `${words(count)} people.`);
}

export async function GET() {
  return new Response(await renderPage(), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
