// Ownership: Member 1 (project owner) — UI/UX.
//
// The larder: six ingredients and where on the island they come from, set as
// a ledger (ingredient, Sinhala name, place, one line on why it matters).
// Motion: as you read down, the row nearest the middle of the screen is the
// one "in hand" (full ink); the rest rest at a lower contrast. Pure state
// toggling on scroll; with reduced motion every row stays at full ink.
import { useRef } from "react";

import { LARDER } from "../../data/home";
import { gsap, MOTION_CONDITIONS, ScrollTrigger, useGSAP } from "../../lib/gsap";
import "./Larder.css";

export function Larder() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        const rows = gsap.utils.toArray<HTMLElement>(".larder__row", root);
        root.dataset.reading = "true";
        const triggers = rows.map((row) =>
          ScrollTrigger.create({
            trigger: row,
            start: "top 58%",
            end: "bottom 58%",
            toggleClass: { targets: row, className: "is-current" },
          }),
        );
        return () => {
          triggers.forEach((trigger) => trigger.kill());
          delete root.dataset.reading;
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="larder" data-surface="light" aria-labelledby="larder-title">
      <div className="larder__inner container">
        <div className="larder__intro">
          <h2 id="larder-title" className="larder__title">
            Where it comes from.
          </h2>
          <p className="larder__text">
            A curry is only as good as what goes into the pot. These six come in from across the island, and we taste
            every delivery before it reaches the kitchen.
          </p>
        </div>

        <ol className="larder__list">
          {LARDER.map((item, index) => (
            <li key={item.name} className="larder__row">
              <span className="larder__number numerals" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="larder__name">
                {item.name}
                <span className="larder__sinhala sinhala" lang="si">
                  {item.sinhala}
                </span>
              </h3>
              <p className="larder__place label">{item.place}</p>
              <p className="larder__note">{item.note}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
