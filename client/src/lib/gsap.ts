// Ownership: Member 1 (project owner) — UI/UX.
//
// Single place where GSAP and its plugins are registered. Import gsap and its
// plugins from here (never straight from "gsap") so registration always happens once.
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Flip, CustomEase);

/**
 * Emil Kowalski's curves (mirrored as --ease-out / --ease-in-out in tokens.css).
 * out: things entering or responding. inOut: things moving across the screen.
 * There is deliberately no ease-in: it makes interfaces feel sluggish.
 */
CustomEase.create("ui-out", "0.23, 1, 0.32, 1");
CustomEase.create("ui-in-out", "0.77, 0, 0.175, 1");

export const EASE = {
  out: "ui-out",
  inOut: "ui-in-out",
  /** Long, calm settle for photographs. */
  settle: "expo.out",
} as const;

gsap.defaults({ ease: EASE.out, duration: 0.6 });

/**
 * Conditions for `gsap.matchMedia().add(MOTION_CONDITIONS, ctx => …)`.
 * Every animated component branches on `ctx.conditions.reduce`, using
 * simple fades instead of movement when the user prefers reduced motion.
 */
export const MOTION_CONDITIONS = {
  motion: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
} as const;

export type MotionConditions = { motion: boolean; reduce: boolean };

export { gsap, Flip, ScrollTrigger, SplitText, useGSAP };
