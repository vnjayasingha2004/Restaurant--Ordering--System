// Ownership: Member 1 (project owner) — UI/UX.
//
// Delivery. Instead of a drawn map, the section shows the thing customers
// actually get: the live order card. As you scroll past, the order moves
// through its stages (received → in the pot → packed → on the way → at your
// door) and the progress line fills. It previews the Track order page.
// Reduced motion / no JS: a still card resting on "On the way".
import { useRef, type CSSProperties } from "react";

import { DELIVERY_STEPS } from "../../data/home";
import { gsap, MOTION_CONDITIONS, ScrollTrigger, useGSAP } from "../../lib/gsap";
import "./Delivery.css";

/** The stage shown when nothing is animating. */
const RESTING_STEP = 3;

type StepState = "done" | "current" | "next";

function stateOf(index: number, current: number): StepState {
  if (index < current) return "done";
  return index === current ? "current" : "next";
}

export function Delivery() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const card = root?.querySelector<HTMLElement>(".track");
      if (!root || !card) return;
      const steps = gsap.utils.toArray<HTMLElement>(".track__step", root);
      const status = card.querySelector<HTMLElement>(".track__status");
      const last = steps.length - 1;

      const show = (current: number) => {
        steps.forEach((step, index) => (step.dataset.state = stateOf(index, current)));
        card.style.setProperty("--done", String(current / last));
        if (status) status.textContent = DELIVERY_STEPS[current].title;
      };

      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        show(0);
        const trigger = ScrollTrigger.create({
          trigger: card,
          start: "top 75%",
          end: "bottom 35%",
          onUpdate: (self) => show(Math.min(last, Math.floor(self.progress * steps.length))),
        });
        return () => {
          trigger.kill();
          show(RESTING_STEP);
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="delivery" data-surface="light" aria-labelledby="delivery-title">
      <div className="delivery__inner container">
        <div className="delivery__copy">
          <h2 id="delivery-title" className="delivery__title">
            Carried to your door by our own riders.
          </h2>
          <p className="delivery__text">
            We don't hand your dinner to an app. It leaves the pass sealed hot, with the sambols packed apart so nothing
            goes soft, and one of our riders brings it straight to you. You can follow every step.
          </p>
          {/* ASSUMED service figures — confirm with the restaurant. */}
          <dl className="delivery__facts">
            <div>
              <dt className="numerals">5 km</dt>
              <dd>around the kitchen</dd>
            </div>
            <div>
              <dt className="numerals">35 min</dt>
              <dd>on average, door to door</dd>
            </div>
            <div>
              <dt>Live</dt>
              <dd>tracking on every order</dd>
            </div>
          </dl>
        </div>

        <figure className="delivery__demo">
          <div className="track" style={{ "--done": RESTING_STEP / (DELIVERY_STEPS.length - 1) } as CSSProperties}>
            <div className="track__top">
              <span className="track__order label">Order LK-2418</span>
              <span className="track__live label">
                <span className="track__pulse" aria-hidden="true" />
                Live
              </span>
            </div>

            <div className="track__eta">
              <span className="track__status" aria-live="off">
                {DELIVERY_STEPS[RESTING_STEP].title}
              </span>
              <span className="track__arrive">
                Arriving at <span className="numerals">{DELIVERY_STEPS[DELIVERY_STEPS.length - 1].time}</span>
              </span>
            </div>

            <div className="track__body">
              <span className="track__rail" aria-hidden="true">
                <span className="track__fill" />
              </span>
              <ol className="track__steps">
              {DELIVERY_STEPS.map((step, index) => (
                <li key={step.title} className="track__step" data-state={stateOf(index, RESTING_STEP)}>
                  <span className="track__dot" aria-hidden="true" />
                  <span className="track__time numerals">{step.time}</span>
                  <span className="track__title">{step.title}</span>
                  <span className="track__note">{step.note}</span>
                </li>
              ))}
              </ol>
            </div>
          </div>
          <figcaption className="delivery__caption">What you see after ordering. An example order, for illustration.</figcaption>
        </figure>
      </div>
    </section>
  );
}
