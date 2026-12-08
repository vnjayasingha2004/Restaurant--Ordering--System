// Ownership: Member 1 (project owner) — UI/UX.
//
// The restaurant's name, written by hand. "Lakeside" then "Restaurant", in
// Pinyon Script, appear left to right as if a pen were moving along them:
// first a fine gold outline, then the ink filling in a moment behind it, and
// at the end a single swash underneath.
//
// How: each line is drawn twice (outline and fill), each behind its own mask.
// A mask is a rectangle with a feathered right edge that slides across the
// line's measured box, so the letters show in writing order.
//
// Used by the opening scene, the curtain between pages and every "waiting"
// state ("once" writes it a single time; "loop" keeps writing while you wait).
// Reduced motion: the name is simply there.
import { useEffect, useId, useRef } from "react";

import { BRAND } from "../../config/brand";
import { gsap } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import "./Signature.css";

const FONT = '400 100px "Pinyon Script"';
/** Wait at most this long for the script font before writing anyway. */
const FONT_WAIT_MS = 1500;
/** Feathered edge of the pen, in viewBox units. */
const FEATHER = 90;

const LINES = [
  { text: "Lakeside", x: 500, y: 196, size: 200 },
  { text: "Restaurant", x: 540, y: 338, size: 128 },
] as const;

export type SignatureHandle = { finish: () => void };

type SignatureProps = {
  /** Seconds to write the whole name. */
  duration?: number;
  mode?: "once" | "loop";
  /** Called once the name is fully written ("once" only). */
  onWritten?: () => void;
  /** Lets the owner jump to the end (a skip). */
  handleRef?: React.RefObject<SignatureHandle | null>;
  className?: string;
  /** Hidden from screen readers when a parent already names the moment. */
  decorative?: boolean;
};

export function Signature({ duration = 2.6, mode = "once", onWritten, handleRef, className, decorative = false }: SignatureProps) {
  const rootRef = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const written = useRef(onWritten);
  useEffect(() => {
    written.current = onWritten;
  }, [onWritten]);

  useEffect(() => {
    const svg = rootRef.current;
    if (!svg) return;
    let cancelled = false;
    let ctx: gsap.Context | null = null;
    const still = matchesMedia(MEDIA.reducedMotion);

    const start = () => {
      if (cancelled) return;
      svg.dataset.ready = "true";
      if (still) {
        svg.querySelectorAll(".signature__wipe").forEach((wipe) => {
          wipe.setAttribute("width", "1000");
          wipe.setAttribute("height", "400");
        });
        written.current?.();
        return;
      }
      ctx = gsap.context(() => {
        const q = gsap.utils.selector(svg);
        const strokes = q<SVGRectElement>(".signature__wipe--stroke");
        const fills = q<SVGRectElement>(".signature__wipe--fill");
        const swash = q<SVGPathElement>(".signature__swash");
        const texts = q<SVGTextElement>(".signature__fill");

        // Measure each line now that the font is in, and park its pens at the start.
        const boxes = texts.map((text) => text.getBBox());
        boxes.forEach((box, i) => {
          for (const wipe of [strokes[i], fills[i]]) {
            const width = box.width + FEATHER;
            gsap.set(wipe, { attr: { x: box.x - width - 8, y: box.y - 40, width, height: box.height + 80 } });
          }
        });
        gsap.set(swash, { strokeDasharray: 1, strokeDashoffset: 1 });

        // Time is shared by length, so both lines are written at one pace.
        const total = boxes.reduce((sum, box) => sum + box.width, 0);
        const write = duration * 0.86;
        const lag = Math.min(0.35, write * 0.14);
        const tl = gsap.timeline({
          repeat: mode === "loop" ? -1 : 0,
          repeatDelay: 0.2,
          onComplete: () => written.current?.(),
        });
        let at = 0;
        boxes.forEach((box, i) => {
          const time = (write - lag) * (box.width / total);
          const to = { attr: { x: box.x - 8 }, duration: time, ease: "sine.inOut" };
          tl.to(strokes[i], to, at).to(fills[i], to, at + lag);
          at += time;
        });
        tl.to(swash, { strokeDashoffset: 0, duration: duration * 0.18, ease: "power2.out" }, at - 0.05);
        if (mode === "loop") {
          tl.to(svg, { opacity: 0, duration: 0.45, ease: "power1.in" }, "+=0.7");
        }
        if (handleRef) handleRef.current = { finish: () => tl.progress(1) };
      }, svg);
    };

    const timeout = window.setTimeout(start, FONT_WAIT_MS);
    document.fonts
      .load(FONT)
      .catch(() => undefined)
      .then(() => {
        clearTimeout(timeout);
        start();
      });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      ctx?.revert();
      if (handleRef) handleRef.current = null;
    };
  }, [duration, mode, handleRef]);

  return (
    <svg
      ref={rootRef}
      className={`signature${className ? ` ${className}` : ""}`}
      viewBox="0 0 1000 400"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : BRAND.name}
      aria-hidden={decorative ? true : undefined}
    >
      <defs>
        {/* The pen: solid, with a soft leading edge. */}
        <linearGradient id={`${id}-pen`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset={1 - FEATHER / 900} stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {LINES.map((line, i) => (
          <g key={line.text}>
            <mask id={`${id}-stroke-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="400">
              <rect className="signature__wipe signature__wipe--stroke" x="-1000" y="0" width="0" height="400" fill={`url(#${id}-pen)`} />
            </mask>
            <mask id={`${id}-fill-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="400">
              <rect className="signature__wipe signature__wipe--fill" x="-1000" y="0" width="0" height="400" fill={`url(#${id}-pen)`} />
            </mask>
          </g>
        ))}
      </defs>

      {LINES.map((line, i) => (
        <g key={line.text} className="signature__line" style={{ fontSize: line.size }}>
          <text className="signature__stroke" x={line.x} y={line.y} mask={`url(#${id}-stroke-${i})`}>
            {line.text}
          </text>
          <text className="signature__fill" x={line.x} y={line.y} mask={`url(#${id}-fill-${i})`}>
            {line.text}
          </text>
        </g>
      ))}

      <path className="signature__swash" pathLength={1} d="M318 372 C 430 352, 600 350, 720 362 S 840 378, 884 352" />
    </svg>
  );
}
