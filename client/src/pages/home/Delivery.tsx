// Ownership: Member 1 (project owner) — UI/UX.
//
// Delivery: one of our riders on the road, the three facts people ask about,
// and the way to order. The photo opens out from the arch as it scrolls in
// (motion only); without motion it is simply there.
import { useRef } from "react";
import { Link } from "react-router-dom";

import { Photo } from "../../components/ui/Photo";
import { ArrowIcon } from "../../components/ui/icons";
import { PHOTOS } from "../../data/photos";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./Delivery.css";

export function Delivery() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        gsap.from(".delivery__photo", {
          clipPath: "inset(12% 10% 0 10% round 999px 999px 0 0)",
          duration: 1.2,
          ease: EASE.out,
          scrollTrigger: { trigger: ".delivery__photo", start: "top 80%", once: true },
        });
        gsap.from(".delivery__photo img", {
          scale: 1.12,
          duration: 1.6,
          ease: EASE.out,
          scrollTrigger: { trigger: ".delivery__photo", start: "top 80%", once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="delivery" data-surface="light" aria-labelledby="delivery-title">
      <div className="delivery__inner container">
        <div className="delivery__copy" data-slide="left">
          <h2 id="delivery-title" className="delivery__title">
            Delivered by our own riders.
          </h2>
          <p className="delivery__text">
            Our own riders bring dinner to your door across Colombo and the nearby suburbs. It leaves the pass the moment
            it's ready, curries packed apart from the rice, still hot when you open it.
          </p>
          <dl className="delivery__facts">
            <div>
              <dt>Colombo</dt>
              <dd>and the nearby suburbs</dd>
            </div>
            <div>
              <dt>Fast</dt>
              <dd>straight from the pass to you</dd>
            </div>
            <div>
              <dt>Live</dt>
              <dd>tracking on every order</dd>
            </div>
          </dl>
          <div>
            <Link className="button" to="/menu">
              Order for delivery <ArrowIcon className="button__arrow" />
            </Link>
          </div>
        </div>

        <div className="delivery__photo">
          <Photo photo={PHOTOS.deliveryRider} sizes="(min-width: 64rem) 55vw, 92vw" focus="45% 55%" />
        </div>
      </div>
    </section>
  );
}
