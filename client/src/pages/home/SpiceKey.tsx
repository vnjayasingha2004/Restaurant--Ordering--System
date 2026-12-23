// Ownership: Member 1 (project owner) — UI/UX.
//
// How hot is it? Five levels, each drawn with single-stroke chillies that trace
// themselves in as the key comes into view (hotter levels draw last), plus the
// vegetarian mark. Shown before any list of dishes, so the marks on the dishes
// already mean something when the diner reaches them (Home and Menu).
// `compact` is the Menu page's one-line legend: names only, notes kept for
// screen readers.
import { useRef } from "react";

import { ChilliIcon, LeafIcon } from "../../components/ui/icons";
import { SPICE_LEVELS } from "../../data/home";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./SpiceKey.css";

export function SpiceKey({ compact = false }: { compact?: boolean }) {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        const strokes = gsap.utils.toArray<SVGPathElement>(".spice__icons path, .spice__veg path", rootRef.current);
        gsap.fromTo(
          strokes,
          { strokeDasharray: 1, strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 0.7,
            ease: EASE.out,
            stagger: 0.06,
            scrollTrigger: { trigger: rootRef.current, start: "top 80%", once: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      className={compact ? "spice spice--compact" : "spice container"}
      aria-labelledby="spice-title"
    >
      <div className="spice__head">
        <h2 id="spice-title" className="spice__title">
          {compact ? "How hot is it?" : "Before you order: how hot is it?"}
        </h2>
        <p className="spice__lead">
          {compact
            ? "Anything can be made milder: tell the kitchen in the note at checkout."
            : "Every dish on our menu carries these marks. Anything can be made milder: tell the kitchen in the note at checkout."}
        </p>
      </div>
      <dl className="spice__levels">
        {SPICE_LEVELS.map((level) => (
          <div key={level.level} className="spice__level" data-slide={compact ? undefined : "right"}>
            <dt>
              <span className="spice__icons" aria-hidden="true">
                {level.level === 0 ? (
                  <span className="spice__none" />
                ) : (
                  Array.from({ length: level.level }, (_, i) => <ChilliIcon key={i} />)
                )}
              </span>
              <span className="spice__name">{level.name}</span>
            </dt>
            <dd className={compact ? "visually-hidden" : "spice__note"}>{level.note}</dd>
          </div>
        ))}
        <div className="spice__level">
          <dt>
            <span className="spice__icons spice__veg" aria-hidden="true">
              <LeafIcon />
            </span>
            <span className="spice__name">Vegetarian</span>
          </dt>
          <dd className={compact ? "visually-hidden" : "spice__note"}>
            No meat, fish or Maldive fish. Ask us about vegan.
          </dd>
        </div>
      </dl>
    </section>
  );
}
