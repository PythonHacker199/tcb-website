"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect } from "react";

gsap.registerPlugin(ScrollTrigger);

/**
 * Lenis smooth scrolling, driven by the GSAP ticker so Lenis, ScrollTrigger and the
 * VoyageController share one clock and never disagree about where the page is. Native scrolling
 * (no Lenis) under prefers-reduced-motion. Scrolling is never hijacked: Lenis only smooths it.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      autoRaf: false,
      duration: 1.15,
      anchors: { offset: -20 },
      smoothWheel: true,
    });
    window.tcbLenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      if (window.tcbLenis === lenis) delete window.tcbLenis;
      lenis.destroy();
    };
  }, []);
  return null;
}
