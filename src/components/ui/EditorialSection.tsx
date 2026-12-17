import TorchTitle from "./TorchTitle";

/**
 * EditorialSection: the heading every scene of the Digital Odyssey opens with, so all eight read
 * as one editorial system. A rule, the scene label ("Scene 03"), the scene name, the title on a
 * masked line and an optional standfirst. Its entrance is a GSAP timeline owned by
 * VoyageController (.ed-* classes), played once; with reduced motion it is simply there.
 */
export default function EditorialSection({
  eyebrow,
  title,
  sub,
  align = "left",
  cmd,
}: {
  /** "Scene 03 · Community Harbor" (or any label) */
  eyebrow: string;
  title: React.ReactNode;
  sub?: string;
  align?: "left" | "center";
  cmd?: string;
}) {
  const center = align === "center";
  const m = /^(Scene \d+)\s*·\s*(.*)$/.exec(eyebrow);
  return (
    <div className={`mb-12 flex flex-col gap-4 md:mb-16 ${center ? "items-center text-center" : ""}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="ed-rule" aria-hidden />
        {m ? (
          <>
            <span className="ed-scene font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">{m[1]}</span>
            <span className="eyebrow ed-eyebrow">{m[2]}</span>
          </>
        ) : (
          <span className="eyebrow ed-eyebrow">{eyebrow}</span>
        )}
        {cmd && <span className="chip hidden sm:inline-flex">$ {cmd}</span>}
      </div>
      <div className="ed-line-wrap">
        <div className="ed-line">
          <TorchTitle className={`section-title text-4xl sm:text-5xl md:text-6xl ${center ? "max-w-3xl" : "max-w-4xl"}`}>{title}</TorchTitle>
        </div>
      </div>
      {sub && <p className="ed-sub max-w-2xl text-base text-muted md:text-lg">{sub}</p>}
    </div>
  );
}
