"use client";

import { toggleTheme, useTheme } from "@/lib/theme";

/** Switches between the default Azure look and the Ink & Gold palette; the choice is remembered. */
export default function ThemeToggle({ className = "", withLabel = false }: { className?: string; withLabel?: boolean }) {
  const theme = useTheme();
  const next = theme === "ink" ? "Azure" : "Ink & Gold";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to the ${next} theme`}
      title={`Switch to the ${next} theme`}
      className={`inline-flex items-center gap-2 ${className}`}
    >
      {/* Two-tone dot: turns half a circle when the theme changes. */}
      <span className="relative grid h-4 w-4 place-items-center" aria-hidden>
        <span
          className="absolute inset-0 rounded-full transition-transform duration-500"
          style={{
            background: "conic-gradient(from 225deg, #3b7be3 0 50%, #b3a4db 50% 100%)",
            transform: theme === "ink" ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
        <span className="absolute inset-[3px] rounded-full bg-canvas" />
        <span className="relative h-1.5 w-1.5 rounded-full" style={{ background: theme === "ink" ? "#b3a4db" : "#3b7be3" }} />
      </span>
      {withLabel && <span>Theme: {theme === "ink" ? "Ink & Gold" : "Azure"}</span>}
    </button>
  );
}
