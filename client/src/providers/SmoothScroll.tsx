// Ownership: Member 1 (project owner) — UI/UX.
//
// Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger and Lenis
// share one clock. Smoothing is off for reduced motion and on touch-first devices
// (touch keeps native momentum scrolling); the Lenis instance still exists in
// those cases so `scrollTo`, `stop()` and `start()` keep working everywhere.
import "lenis/dist/lenis.css";

import type { LenisOptions } from "lenis";
import { ReactLenis, useLenis } from "lenis/react";
import { useEffect, useMemo, type ReactNode } from "react";

import { gsap, ScrollTrigger } from "../lib/gsap";
import { useIsCoarsePointer, usePrefersReducedMotion } from "../lib/media";

function GsapLenisBridge() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const unsubscribe = lenis.on("scroll", ScrollTrigger.update);
    ScrollTrigger.refresh();
    return () => {
      unsubscribe();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, [lenis]);

  return null;
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();
  const coarsePointer = useIsCoarsePointer();

  const options = useMemo<LenisOptions>(
    () => ({
      autoRaf: false,
      lerp: 0.1,
      smoothWheel: !reducedMotion && !coarsePointer,
      syncTouch: false,
      anchors: reducedMotion ? { immediate: true } : true,
    }),
    [reducedMotion, coarsePointer],
  );

  return (
    <ReactLenis root options={options}>
      <GsapLenisBridge />
      {children}
    </ReactLenis>
  );
}
