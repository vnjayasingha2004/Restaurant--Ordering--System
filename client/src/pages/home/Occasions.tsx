// Ownership: Member 1 (project owner) — UI/UX.
//
// Beyond the dining room: the chef's table, the private room, the terrace,
// celebrations and gift vouchers, set as a ledger (name, who it's for, one
// line on what it is). Research: fine-dining sites give private dining and
// gifts their own place on the home page.
// Motion: as you read down, the row nearest the middle of the screen is the
// one "in hand" (full ink); the rest rest at a lower contrast. Pure state
// toggling on scroll; with reduced motion every row stays at full ink.
import { useRef } from "react";

import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../../config/restaurant";
import { OCCASIONS } from "../../data/home";
import { gsap, MOTION_CONDITIONS, ScrollTrigger, useGSAP } from "../../lib/gsap";
import "./Occasions.css";

export function Occasions() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        const rows = gsap.utils.toArray<HTMLElement>(".occasions__row", root);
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
    <section ref={rootRef} className="occasions" data-surface="light" aria-labelledby="occasions-title">
      <div className="occasions__inner container">
        <div className="occasions__intro">
          <h2 id="occasions-title" className="occasions__title">
            Private dining and events.
          </h2>
          <p className="occasions__text">
            A birthday, a proposal, a table of clients you need to impress, or the whole family in one room. Tell us
            the day and how many, and our events team will plan the rest with you.
          </p>
          <p className="occasions__enquire">
            <span className="label">Events team</span>
            <a className="occasions__phone numerals link-draw" href={RESTAURANT_PHONE_LINK}>
              {RESTAURANT_PHONE}
            </a>
          </p>
        </div>

        <ul className="occasions__list">
          {OCCASIONS.map((item, index) => (
            <li key={item.name} className="occasions__row" data-slide={index % 2 === 0 ? "left" : "right"}>
              <h3 className="occasions__name">{item.name}</h3>
              <p className="occasions__place label">{item.guests}</p>
              <p className="occasions__note">{item.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
