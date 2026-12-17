"use client";

import { useSyncExternalStore } from "react";

/** "azure" is the default cyan / dark-azure look; "ink" is ink navy with muted gold. */
export type Theme = "azure" | "ink";

/** Also read by the boot script in app/layout.tsx; keep the two in sync. */
export const THEME_KEY = "tcb-theme";
const THEME_EVENT = "tcb:theme";
const META_COLOR: Record<Theme, string> = { azure: "#091026", ink: "#161c35" };

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "ink" ? "ink" : "azure";
}

function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

export function setTheme(next: Theme) {
  const root = document.documentElement;
  // Animate the colour change briefly, then drop the transition so it never slows normal UI.
  root.classList.add("theme-anim");
  if (next === "ink") root.dataset.theme = "ink";
  else delete root.dataset.theme;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", META_COLOR[next]);
  window.dispatchEvent(new Event(THEME_EVENT));
  window.setTimeout(() => root.classList.remove("theme-anim"), 500);
}

export function toggleTheme() {
  setTheme(readTheme() === "ink" ? "azure" : "ink");
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "azure");
}

/** A CSS colour variable's current value, updated when the theme changes (for WebGL scenes). */
export function useCssColor(name: `--${string}`, fallback: string): string {
  return useSyncExternalStore(
    subscribe,
    () => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback,
    () => fallback,
  );
}
