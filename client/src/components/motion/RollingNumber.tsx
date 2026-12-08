// Ownership: Member 1 (project owner) — UI/UX.
//
// A figure whose digits roll up into place, like the wheels of a phone's time
// picker. Each digit is a reel of 0–9 repeated a few times; when the figure
// scrolls into view every reel spins upward, slows, overshoots a hair and
// snaps onto its digit. Reels further right spin a little longer, so the
// figure lands left to right. Anything that isn't a digit ("°", " s") stays
// put.
// Screen readers get the plain value; the reels are decorative. With reduced
// motion (or before JavaScript runs) the reels already rest on their digits.
import { useRef } from "react";

import { gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./RollingNumber.css";

/** Whole turns of 0–9 a reel makes before it lands. */
const TURNS = 2;
const DIGITS = Array.from({ length: 10 * (TURNS + 1) }, (_, i) => i % 10);

type Props = {
  value: string;
  className?: string;
  /** Seconds to wait after the figure enters the view (to stagger a row). */
  delay?: number;
};

export function RollingNumber({ value, className, delay = 0 }: Props) {
  const rootRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        const strips = gsap.utils.toArray<HTMLElement>(".roll__strip", root);
        const percent = (index: number) => (-index / DIGITS.length) * 100;
        const tl = gsap.timeline({ scrollTrigger: { trigger: root, start: "top 88%", once: true } });
        strips.forEach((strip, i) => {
          const land = TURNS * 10 + Number(strip.dataset.digit);
          const spin = 1.15 + i * 0.22;
          tl.fromTo(
            strip,
            { y: 0, yPercent: percent(0), filter: "blur(2px)" },
            { yPercent: percent(land + 0.16), duration: spin, ease: "power3.out" },
            delay + i * 0.06,
          )
            // The picker's snap: back onto the digit, sharp again.
            .to(strip, { yPercent: percent(land), filter: "blur(0px)", duration: 0.32, ease: "sine.inOut" });
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [value] },
  );

  return (
    <span ref={rootRef} className={["roll", className].filter(Boolean).join(" ")}>
      <span className="visually-hidden">{value}</span>
      <span className="roll__figure" aria-hidden="true">
        {[...value].map((char, i) =>
          /\d/.test(char) ? (
            <span key={i} className="roll__reel">
              <span
                className="roll__strip"
                data-digit={char}
                style={{ transform: `translateY(${(-(TURNS * 10 + Number(char)) / DIGITS.length) * 100}%)` }}
              >
                {DIGITS.map((digit, n) => (
                  <span key={n} className="roll__digit">
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i} className="roll__char">
              {char}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
