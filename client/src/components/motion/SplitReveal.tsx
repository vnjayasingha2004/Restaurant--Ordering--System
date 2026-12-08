// Ownership: Member 1 (project owner) — UI/UX.
//
// Masked line or word reveal with SplitText. Plays when scrolled into view, or
// straight away with `immediate` (for above-the-fold headings). SplitText keeps
// the original text available to screen readers (aria: "auto").
import { useRef, type ReactNode } from "react";

import { EASE, gsap, MOTION_CONDITIONS, SplitText, useGSAP, type MotionConditions } from "../../lib/gsap";
import "./SplitReveal.css";

type SplitRevealProps = {
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div" | "span";
  id?: string;
  by?: "lines" | "words";
  className?: string;
  delay?: number;
  stagger?: number;
  /** Play on mount instead of on scroll. */
  immediate?: boolean;
  /** ScrollTrigger start position. */
  start?: string;
};

export function SplitReveal({
  children,
  as = "div",
  id,
  by = "lines",
  className = "",
  delay = 0,
  stagger,
  immediate = false,
  start = "top 85%",
}: SplitRevealProps) {
  // Typed as a div so one ref fits every allowed tag; all are plain HTMLElements to GSAP.
  const Tag = as as "div";
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const element = ref.current;
      if (!element) return;
      const mm = gsap.matchMedia();

      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as MotionConditions;
        const scrollTrigger = immediate ? undefined : { trigger: element, start, once: true };

        if (reduce) {
          gsap.fromTo(element, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, delay, scrollTrigger });
          return;
        }

        const split = SplitText.create(element, {
          type: by === "lines" ? "lines" : "words",
          mask: by,
          autoSplit: true,
          onSplit(self) {
            gsap.set(element, { autoAlpha: 1 });
            return gsap.from(self[by], {
              yPercent: 110,
              duration: 1.1,
              ease: EASE.out,
              stagger: stagger ?? (by === "lines" ? 0.1 : 0.04),
              delay,
              scrollTrigger,
            });
          },
        });
        return () => split.revert();
      });

      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} id={id} className={`split-reveal ${className}`.trim()}>
      {children}
    </Tag>
  );
}
