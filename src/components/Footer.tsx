import { nav, site } from "@/data/site";
import { IconArrow, IconInstagram, IconLinkedIn, IconX, Logo } from "./ui/Icons";
import Reveal from "./ui/Reveal";
import TorchTitle from "./ui/TorchTitle";

const socials = [
  { ...site.socials.instagram, Icon: IconInstagram, name: "Instagram" },
  { ...site.socials.linkedin, Icon: IconLinkedIn, name: "LinkedIn" },
  { ...site.socials.x, Icon: IconX, name: "X" },
];

export default function Footer({ session }: { session: string }) {
  return (
    <footer className="relative mt-10 overflow-hidden">
      {/* Mission Control: the journey ends at the call to action */}
      <div aria-hidden className="pointer-events-none mx-auto mb-10 h-px max-w-5xl bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      <div id="harbor" className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="glass-strong ring-gradient relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-12 md:py-20">
            <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-azure-2/25 blur-3xl" />
            {/* signal rings: slow pulses rising from the dock below the card */}
            <svg aria-hidden viewBox="0 0 400 120" className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-28 w-full max-w-3xl">
              {[0, 1, 2].map((i) => (
                <ellipse
                  key={i}
                  cx="200"
                  cy="130"
                  rx="190"
                  ry="44"
                  className="voyage-ripple fill-none stroke-accent/25"
                  strokeWidth="1"
                  style={{ animationDelay: `${i * 1.05}s` }}
                />
              ))}
            </svg>
            <span className="eyebrow">Sector 08 · Mission Control</span>
            <span className="chip ml-2 hidden sm:inline-flex">$ git checkout -b you</span>
            <TorchTitle className="section-title mx-auto mt-4 max-w-3xl text-4xl sm:text-6xl">
              Ready to break some <span className="text-gradient">code?</span>
            </TorchTitle>
            <p className="mx-auto mt-4 max-w-xl text-muted">
              Workshops, hackathons, late-night debugging and a crew that has your back. Your first commit starts here.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a href={site.socials.instagram.href} target="_blank" rel="noreferrer" className="btn-primary">
                Follow on Instagram <IconArrow className="h-4 w-4" />
              </a>
              <a href={site.socials.linkedin.href} target="_blank" rel="noreferrer" className="btn-ghost">
                Connect on LinkedIn
              </a>
            </div>
          </div>
        </Reveal>
      </div>

      <div className="mx-auto mt-20 max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-10 border-t border-white/5 pt-10 md:flex-row">
          <div className="max-w-sm space-y-3">
            <Logo />
            <p className="text-sm text-muted">{site.tagline} {site.college}.</p>
          </div>
          <div className="flex gap-16">
            <div>
              <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-subtle">Explore</div>
              <ul className="space-y-2 text-sm">
                {nav.map((n) => (
                  <li key={n.id}>
                    <a href={`#${n.id}`} className="text-muted transition-colors hover:text-ink">{n.label}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-subtle">Follow</div>
              <ul className="space-y-2 text-sm">
                {socials.map((s) => (
                  <li key={s.name}>
                    <a href={s.href} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-muted transition-colors hover:text-ink">
                      <s.Icon className="h-4 w-4" /> {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none mt-12 select-none overflow-hidden px-2 text-center">
        <div className="font-display text-[17vw] font-bold leading-[0.8] tracking-tighter text-transparent [-webkit-text-stroke:1px_rgb(255_255_255/0.09)]">
          CODEBREAKERS
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-6 text-xs text-subtle sm:flex-row sm:px-8">
        <span>© {session} TheCodeBreakers. All rights reserved.</span>
        <span className="font-mono">built with Next.js · Three.js · lots of ☕ · mascot: Byte 🐾</span>
      </div>
    </footer>
  );
}
