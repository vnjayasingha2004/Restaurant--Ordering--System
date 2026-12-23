// Ownership: Member 1 (project owner) — UI/UX.
//
// Reservation teaser. A lake-view table (rendered from our own 3D room) sits behind an arched doorway with
// two latticed timber doors; as you scroll, the doors swing open on their
// hinges (a real 3D swing, scrubbed to the scroll) — a preview of the walk-in
// reservation in Phase 4. Reduced motion: the doors are simply open.
import { useRef } from "react";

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
    <section ref={rootRef} className="lake-door" data-surface="dark" aria-labelledby="reserve-title">
      <div className="lake-door__inner container">
        <div className="lake-door__copy">
          <p className="lake-door__eyebrow label">Tables from 18.00</p>
          <h2 id="reserve-title" className="lake-door__title">
            Watch the lake go gold.
          </h2>
          <p className="lake-door__text">
            Around half past six the sun drops behind the water and the room turns amber. Book early and the best seat
            in the house is yours.
          </p>
          <MagneticButton to="/reserve">
            Reserve a table
          </MagneticButton>
        </div>

        <div className="door" data-cursor="view">
          <div className="door__room">
            <Photo photo={PHOTOS.lakeView} sizes="(min-width: 64rem) 36vw, 88vw" focus="50% 55%" />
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
