/**
 * Byte's starship, the one vehicle of the journey, seen from above with the nose pointing
 * right (+x) so a parent can rotate it to the flight path's heading. The viewBox centre (0, 0)
 * is the ship's centre. Colours come from the theme tokens; the engine flicker, ion trail and
 * nav-light blink are CSS animations (.voyage-* in globals.css) that stop under
 * prefers-reduced-motion. Byte sits in the cockpit.
 */
export default function Starship({ className = "", trail = true }: { className?: string; trail?: boolean }) {
  return (
    <svg viewBox="-82 -30 122 60" className={`overflow-visible ${className}`} aria-hidden>
      <defs>
        <linearGradient id="ship-trail" x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.75" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* shield pulse */}
      <ellipse className="voyage-ripple fill-none stroke-accent/25" cx="2" cy="0" rx="36" ry="20" strokeWidth="1" />

      {/* ion trail from both engines */}
      {trail && (
        <g className="voyage-trail" strokeLinecap="round">
          <path d="M-34 -7 H-82" stroke="url(#ship-trail)" strokeWidth="3.2" />
          <path d="M-34 7 H-82" stroke="url(#ship-trail)" strokeWidth="3.2" />
          <path d="M-36 -7 H-74 M-36 7 H-74" className="stroke-ink/40" strokeWidth="0.8" strokeDasharray="2 7" />
        </g>
      )}

      {/* engine flames */}
      <g className="voyage-flame">
        <ellipse cx="-36" cy="-7" rx="6" ry="2.6" className="fill-accent/70" />
        <ellipse cx="-36" cy="7" rx="6" ry="2.6" className="fill-accent/70" />
        <ellipse cx="-34.5" cy="-7" rx="3" ry="1.4" className="fill-ink" />
        <ellipse cx="-34.5" cy="7" rx="3" ry="1.4" className="fill-ink" />
      </g>

      {/* swept wings */}
      <path d="M4 -8 L-14 -25 L-24 -24 L-16 -9 Z" className="fill-surface stroke-accent/70" strokeWidth="1" />
      <path d="M4 8 L-14 25 L-24 24 L-16 9 Z" className="fill-surface stroke-accent/70" strokeWidth="1" />
      <path d="M-8 -14 L-19 -22 M-8 14 L-19 22" className="stroke-accent/45" strokeWidth="0.8" />

      {/* engine pods */}
      <rect x="-33" y="-11" width="13" height="8" rx="2.5" className="fill-raised stroke-accent/60" strokeWidth="0.9" />
      <rect x="-33" y="3" width="13" height="8" rx="2.5" className="fill-raised stroke-accent/60" strokeWidth="0.9" />

      {/* hull */}
      <path d="M38 0 L12 -9 L-18 -10 Q-26 -9 -27 0 Q-26 9 -18 10 L12 9 Z" className="fill-raised stroke-accent" strokeWidth="1.3" />
      <path d="M30 0 H-20" className="stroke-accent/45" strokeWidth="0.8" />
      <path d="M-4 -6 H-16 M-4 6 H-16" className="stroke-ink/15" strokeWidth="0.7" />

      {/* nav lights on the wing tips */}
      <circle cx="-22" cy="-24" r="1.5" className="voyage-navlight fill-highlight" />
      <circle cx="-22" cy="24" r="1.5" className="voyage-navlight fill-accent" />

      {/* cockpit canopy with Byte: teal helmet ring with cat ears */}
      <ellipse cx="14" cy="0" rx="11" ry="6.4" className="fill-azure/80 stroke-accent/80" strokeWidth="0.9" />
      <g transform="translate(13 0)">
        <path d="M-2.6 -3.6 L-1.2 -6 L0 -3.8 Z M-2.6 3.6 L-1.2 6 L0 3.8 Z" className="fill-ink/80" />
        <circle r="3.6" className="fill-accent" />
        <circle r="2.3" className="fill-[#ffe3d3]" />
      </g>
      <path d="M20 -3.5 Q24 0 20 3.5" className="fill-none stroke-ink/40" strokeWidth="0.8" />
    </svg>
  );
}
