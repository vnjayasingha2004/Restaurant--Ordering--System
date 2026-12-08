// Ownership: Member 1 (project owner) — UI/UX.
//
// Reservation teaser. The garden dining room sits behind an arched doorway with
// two latticed timber doors; as you scroll, the doors swing open on their
// hinges (a real 3D swing, scrubbed to the scroll) — a preview of the walk-in
// reservation in Phase 4. Reduced motion: the doors are simply open.
import { useRef } from "react";
import { Link } from "react-router-dom";

import { MagneticButton } from "../../components/motion/MagneticButton";
import { Photo } from "../../components/ui/Photo";
import { PHOTOS } from "../../data/photos";
import { gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./ReserveDoor.css";

export function ReserveDoor() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        const root = rootRef.current;
        if (!root) return;
        root.dataset.doors = "closed";
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: ".door", start: "top 70%", end: "center 40%", scrub: 0.6 },
          })
          .to(".door__leaf--left", { rotationY: -96 }, 0)
          .to(".door__leaf--right", { rotationY: 96 }, 0)
          .fromTo(".door__room img", { scale: 1.18 }, { scale: 1 }, 0);
        return () => {
          delete root.dataset.doors;
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="reserve" data-surface="dark" aria-labelledby="reserve-title">
      <div className="reserve__inner container">
        <div className="reserve__copy">
          <h2 id="reserve-title" className="reserve__title">
            Book a table by the water.
          </h2>
          <p className="reserve__text">
            Timber tables under wicker lamps, tall windows onto the lake. Walk in and choose your table in 3D, or pick it
            from a simple floor plan.
          </p>
          {/* TODO(Phase 4): preload the 3D scene on pointer enter. */}
          <MagneticButton to="/reserve" arrow>
            Reserve a table
          </MagneticButton>
          {/* ASSUMED: private room and capacity — confirm with the restaurant. */}
          <div className="reserve__private">
            <h3 className="reserve__private-title">Celebrations on the verandah</h3>
            <p className="reserve__private-text">
              The verandah room seats up to twenty-four for birthdays, homecomings and almsgiving lunches. We build the
              menu with you, from a short-eats table to a full rice-and-curry spread.
            </p>
            <Link to="/reserve" className="reserve__private-link link-draw">
              Ask about the verandah room
            </Link>
          </div>
        </div>

        <div className="door" data-cursor="view">
          <div className="door__room">
            <Photo photo={PHOTOS.diningRoom} sizes="(min-width: 64rem) 36vw, 88vw" focus="50% 60%" />
          </div>
          <div className="door__leaf door__leaf--left" aria-hidden="true">
            <span className="door__handle" />
          </div>
          <div className="door__leaf door__leaf--right" aria-hidden="true">
            <span className="door__handle" />
          </div>
        </div>
      </div>
    </section>
  );
}
