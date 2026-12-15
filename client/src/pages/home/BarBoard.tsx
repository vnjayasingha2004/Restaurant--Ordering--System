// Ownership: Member 1 (project owner) — UI/UX.
//
// The bar, set like a printed drinks board: name, dotted leader, price, and a
// quiet note underneath. The leaders draw in row by row as the board arrives;
// everything is readable before that happens.
import { useRef } from "react";

import { BAR } from "../../data/home";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./BarBoard.css";

const formatPrice = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 }).format;

export function BarBoard() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        gsap.from(".bar__leader", {
          scaleX: 0,
          duration: 0.9,
          ease: EASE.out,
          stagger: { each: 0.07, ease: "power1.in" },
          scrollTrigger: { trigger: ".bar__groups", start: "top 78%", once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="bar" aria-labelledby="bar-title">
      <div className="bar__inner container">
        <div className="bar__intro">
          <h2 id="bar-title" className="bar__title">
            A drink at the window while the lake goes dark.
          </h2>
          <p className="bar__text">
            Come early and take the terrace, or stay late at the bar. The cocktails start with aged arrack, the 120 wines
            were picked to go with the food, and the glasses without alcohol get the same attention.
          </p>
        </div>

        <div className="bar__groups">
          {BAR.map((group) => (
            <section key={group.group} className="bar__group" aria-label={group.group}>
              <h3 className="bar__group-title label">{group.group}</h3>
              <ul className="bar__list">
                {group.items.map((item) => (
                  <li key={item.name} className="bar__row">
                    <span className="bar__line">
                      <span className="bar__name">{item.name}</span>
                      <span className="bar__leader" aria-hidden="true" />
                      <span className="bar__price numerals">{formatPrice(item.price)}</span>
                    </span>
                    <span className="bar__note">{item.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
