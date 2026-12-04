import { useId } from "react";

/**
 * A small, realistic planet drawn in SVG for the flat parts of the page (the journey route and
 * the domain cards), in the same family as the 3D worlds of the universe: natural colours,
 * lit from the right like the 3D scene, with a dark night side and no neon. Drawn in a unit
 * space (radius 1, centred on 0,0) and placed with `cx`, `cy`, `r` inside a parent <svg>.
 */

export type GlyphKind = "earth" | "mars" | "saturn" | "moon" | "jupiter" | "neptune" | "venus" | "uranus";

type Look = { hi: string; base: string; dark: string; atmo?: string; ring?: string };

const LOOKS: Record<GlyphKind, Look> = {
  earth: { hi: "#8fb6dc", base: "#2c5d8f", dark: "#071427", atmo: "#7aa6ff" },
  mars: { hi: "#e0a27a", base: "#a8532c", dark: "#2a0f06" },
  saturn: { hi: "#f3e5c3", base: "#cfb27c", dark: "#3a2c16", ring: "#d8c7a0" },
  moon: { hi: "#dddbd6", base: "#8f8c86", dark: "#1d1c1a" },
  jupiter: { hi: "#f4e8d3", base: "#c9a27c", dark: "#2f1e11" },
  neptune: { hi: "#93b6f0", base: "#2f5fc4", dark: "#06102a", atmo: "#7ea6ff" },
  venus: { hi: "#fcf2d6", base: "#d8bd88", dark: "#3a2b11", atmo: "#f6e2b0" },
  uranus: { hi: "#dff5f5", base: "#93cfd4", dark: "#14292d", ring: "#b7cfd2" },
};

/** Gas-giant bands: [y, half height, colour, opacity]. */
const BANDS: Partial<Record<GlyphKind, [number, number, string, number][]>> = {
  jupiter: [
    [-0.62, 0.1, "#9c6e4a", 0.75],
    [-0.3, 0.07, "#efe2c9", 0.7],
    [-0.05, 0.12, "#a8734c", 0.8],
    [0.28, 0.08, "#f1e6d2", 0.7],
    [0.55, 0.1, "#9a6c48", 0.7],
  ],
  saturn: [
    [-0.5, 0.12, "#b59a68", 0.5],
    [-0.1, 0.1, "#e9dab6", 0.5],
    [0.3, 0.12, "#b8996a", 0.45],
  ],
  neptune: [
    [-0.4, 0.07, "#5d86de", 0.6],
    [0.15, 0.05, "#e7eefc", 0.45],
    [0.5, 0.08, "#1e449c", 0.5],
  ],
  uranus: [[0.25, 0.1, "#b9e3e6", 0.4]],
  venus: [
    [-0.45, 0.16, "#efe0b8", 0.45],
    [0.2, 0.2, "#c7a873", 0.35],
  ],
};

const CRATERS: [number, number, number][] = [
  [0.5, -0.35, 0.12],
  [-0.45, 0.45, 0.1],
  [0.1, 0.65, 0.08],
  [0.65, 0.2, 0.07],
  [-0.6, -0.1, 0.07],
];

/** The order the worlds appear along the journey, one per section (matches the 3D scene). */
export const ROUTE_GLYPHS: GlyphKind[] = ["earth", "mars", "saturn", "moon", "jupiter", "neptune", "venus", "earth"];
/** Eight different worlds for the eight domains. */
export const DOMAIN_GLYPHS: GlyphKind[] = ["earth", "saturn", "neptune", "jupiter", "mars", "venus", "uranus", "moon"];

/** Ring halves: the back half passes over the top of the planet, the front half under it. */
const RING_BACK = "M-1.95 0 A1.95 0.42 0 0 1 1.95 0";
const RING_FRONT = "M-1.95 0 A1.95 0.42 0 0 0 1.95 0";

export default function PlanetGlyph({ kind, cx, cy, r, className = "" }: { kind: GlyphKind; cx: number; cy: number; r: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const look = LOOKS[kind];
  const body = `pg-body-${uid}`;
  const night = `pg-night-${uid}`;
  const clip = `pg-clip-${uid}`;
  const bands = BANDS[kind];

  return (
    <g transform={`translate(${cx} ${cy}) scale(${r})`} className={className}>
      <defs>
        {/* lit from the right, like the 3D universe */}
        <radialGradient id={body} cx="0.68" cy="0.38" r="0.85">
          <stop offset="0" stopColor={look.hi} />
          <stop offset="0.5" stopColor={look.base} />
          <stop offset="1" stopColor={look.dark} />
        </radialGradient>
        <linearGradient id={night} x1="1" y1="0.35" x2="0" y2="0.65">
          <stop offset="0.42" stopColor="#000" stopOpacity="0" />
          <stop offset="0.72" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0.85" />
        </linearGradient>
        <clipPath id={clip}>
          <circle r="1" />
        </clipPath>
      </defs>

      {look.ring && <path d={RING_BACK} transform="rotate(-16)" fill="none" stroke={look.ring} strokeOpacity="0.5" strokeWidth="0.2" />}

      <circle r="1" fill={`url(#${body})`} />

      <g clipPath={`url(#${clip})`}>
        {kind === "earth" && (
          <>
            <path d="M-0.55 -0.55 C-0.2 -0.75 0.1 -0.5 0.05 -0.25 C0 0 -0.35 0.05 -0.4 0.3 C-0.45 0.5 -0.75 0.4 -0.8 0.1 C-0.85 -0.2 -0.75 -0.42 -0.55 -0.55 Z" fill="#4e6b35" opacity="0.9" />
            <path d="M0.3 0.05 C0.55 -0.05 0.8 0.15 0.72 0.42 C0.64 0.66 0.35 0.72 0.25 0.5 C0.17 0.32 0.12 0.12 0.3 0.05 Z" fill="#8a7448" opacity="0.85" />
            <path d="M-0.9 -0.05 C-0.5 -0.15 -0.2 0.02 0.2 -0.08 C0.5 -0.15 0.8 -0.05 1 0.05" fill="none" stroke="#f4f7fb" strokeOpacity="0.55" strokeWidth="0.09" strokeLinecap="round" />
            <path d="M-0.6 0.62 C-0.3 0.5 0.1 0.66 0.5 0.6" fill="none" stroke="#f4f7fb" strokeOpacity="0.45" strokeWidth="0.07" strokeLinecap="round" />
            <ellipse cy="-0.98" rx="0.55" ry="0.16" fill="#f1f5f9" opacity="0.85" />
          </>
        )}
        {kind === "mars" && (
          <>
            <path d="M-0.8 -0.1 C-0.4 -0.3 0 0.05 0.5 -0.15 C0.7 -0.22 0.9 -0.1 1 0 L1 0.3 C0.6 0.15 0.2 0.35 -0.3 0.2 C-0.6 0.12 -0.85 0.2 -1 0.15 Z" fill="#4a1f0e" opacity="0.45" />
            <circle cx="0.35" cy="-0.45" r="0.13" fill="#5a2612" opacity="0.5" />
            <circle cx="-0.2" cy="0.5" r="0.09" fill="#5a2612" opacity="0.45" />
            <ellipse cy="-0.97" rx="0.35" ry="0.11" fill="#f3ebe4" opacity="0.8" />
          </>
        )}
        {kind === "moon" && (
          <>
            <ellipse cx="-0.2" cy="-0.25" rx="0.42" ry="0.3" fill="#3f3d3a" opacity="0.45" />
            <ellipse cx="0.3" cy="0.3" rx="0.28" ry="0.22" fill="#3f3d3a" opacity="0.4" />
            {CRATERS.map(([x, y, cr]) => (
              <circle key={`${x}:${y}`} cx={x} cy={y} r={cr} fill="#2c2b29" fillOpacity="0.35" stroke="#efede8" strokeOpacity="0.35" strokeWidth="0.025" />
            ))}
          </>
        )}
        {bands?.map(([y, h, c, o]) => (
          <ellipse key={y} cy={y} rx="1.15" ry={h} fill={c} opacity={o} transform="rotate(-6)" />
        ))}
        {kind === "jupiter" && <ellipse cx="0.3" cy="0.2" rx="0.17" ry="0.09" fill="#b4553a" opacity="0.85" />}
        {kind === "neptune" && <ellipse cx="0.25" cy="-0.15" rx="0.14" ry="0.07" fill="#0f2766" opacity="0.7" />}
        {/* night side */}
        <circle r="1" fill={`url(#${night})`} />
      </g>

      {/* thin atmosphere on the lit limb */}
      {look.atmo && <path d="M0.2 -0.98 A1 1 0 0 1 0.6 0.8" fill="none" stroke={look.atmo} strokeOpacity="0.5" strokeWidth="0.05" strokeLinecap="round" />}

      {look.ring && <path d={RING_FRONT} transform="rotate(-16)" fill="none" stroke={look.ring} strokeOpacity="0.8" strokeWidth="0.2" />}
    </g>
  );
}
