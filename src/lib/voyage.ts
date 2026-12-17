/**
 * The Digital Odyssey: one ship sails one route through the whole page. Each section of the site
 * is a destination on that route. This file holds the destinations and the live journey state,
 * so the 3D world, the voyage chart, the rail and the jump controls all read the same numbers.
 * The route geometry itself lives in lib/route.ts.
 */

export type Lane = "left" | "right" | "center";

export type Stop = {
  /** id of the section element the destination belongs to */
  id: string;
  /** scene number and name, as printed on the section */
  scene: string;
  name: string;
  /** short label for compact navigation */
  short: string;
  /** chart zone 0…2 */
  zone: 0 | 1 | 2;
  /** which side of the screen the ship sails on while this section is read */
  lane: Lane;
};

export const STOPS: Stop[] = [
  { id: "top", scene: "01", name: "Awakening", short: "Awakening", zone: 0, lane: "center" },
  { id: "voyage", scene: "02", name: "The Voyage", short: "Voyage", zone: 0, lane: "right" },
  { id: "about", scene: "03", name: "Community Harbor", short: "Community", zone: 0, lane: "right" },
  { id: "domains", scene: "04", name: "Technology Citadel", short: "Domains", zone: 1, lane: "right" },
  { id: "events", scene: "05", name: "Event Harbor", short: "Events", zone: 1, lane: "left" },
  { id: "history", scene: "06", name: "Living Archive", short: "Archive", zone: 2, lane: "right" },
  { id: "leaderboard", scene: "07", name: "Hall of Stars", short: "Leaderboard", zone: 2, lane: "left" },
  { id: "team", scene: "08", name: "The Council", short: "Council", zone: 2, lane: "right" },
  { id: "harbor", scene: "09", name: "Final Harbor", short: "Harbor", zone: 2, lane: "right" },
];

/**
 * Live journey state. VoyageController writes it on every tick of the GSAP ticker; the 3D world
 * and the chart read it (deliberately not React state: it changes every frame).
 * - f: scroll position along the destinations, 0 at the first, STOPS.length - 1 at the last
 * - t: the ship's position along the route, 0…1 of its length, sprung towards the docked target
 *   (so it speeds up and slows down smoothly and moors at each destination)
 * - lane: -1 (ship on the left of the screen) … +1 (right), eased between destinations
 * - speed: 0…1, how fast the ship is moving (for wake and spray)
 * - racing: the Events Grand Prix fills the screen, so the world pauses and the ship moors
 * - intro: 0…1, the Awakening sequence (signal, ocean reveal, ship entrance)
 * - domain: index of the domain tower to light up (hover in the Technology Citadel), -1 for none
 * - council: the Council's Architecture view is on screen, so the camera leaves the ship and
 *   tours the citadel; focus is the department in view (index in DEPARTMENTS, -1 overview) and
 *   lights the parts of the citadel it lives in (bitmask, see lib/council.ts)
 */
export const journey = { f: 0, t: 0, lane: 1, speed: 0, racing: false, intro: 0, domain: -1, council: false, focus: -1, lights: 0 };

/** Where on screen the reading line sits, as a fraction of the viewport height. */
export const READING_LINE = 0.55;

/** Which destination the reader is at: the last section top at or above the reading line. */
export function activeStop(tops: number[], readingY: number) {
  let idx = 0;
  for (let i = 0; i < tops.length; i++) if (tops[i] <= readingY + 4) idx = i;
  return idx;
}
