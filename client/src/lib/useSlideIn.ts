// Ownership: Member 1 (project owner) — UI/UX.
//
// Side entrances for the home page, so not everything rises from below.
// Mark an element data-slide="left" (comes in from the left) or "right"
// (from the right). Elements arriving together come in one after another.
// Runs once per element; with reduced motion nothing moves.
import { EASE, gsap, MOTION_CONDITIONS, ScrollTrigger, useGSAP } from "./gsap";

const DISTANCE = 120;

export function useSlideIn() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_CONDITIONS.motion, () => {
      const triggers = (["left", "right"] as const).flatMap((side) => {
        const items = gsap.utils.toArray<HTMLElement>(`[data-slide="${side}"]`);
        if (items.length === 0) return [];
        gsap.set(items, { x: side === "left" ? -DISTANCE : DISTANCE, autoAlpha: 0 });
        return ScrollTrigger.batch(items, {
          start: "top 85%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, { x: 0, autoAlpha: 1, duration: 1.1, ease: EASE.settle, stagger: 0.12, overwrite: true }),
        });
      });
      return () => triggers.forEach((trigger) => trigger.kill());
    });
    return () => mm.revert();
  });
}
