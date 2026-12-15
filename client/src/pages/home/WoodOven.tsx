// Ownership: Member 1 (project owner) — UI/UX.
//
// Wood-fired pizza. The photograph, a pizza in the mouth of the live fire, is
// framed by the site's arch. The one idea: the oven door opens as you scroll
// in. The arch widens from a narrow slot to its full width while the picture
// settles from a slight zoom, scrubbed by the scroll. The fire's glow then
// breathes gently around the frame. The oven's figures roll up into place
// like a phone's time picker (RollingNumber).
// Reduced motion: the arch is open from the start; the pizzas simply fade in.
import { useRef } from "react";
import { Link } from "react-router-dom";

import { RollingNumber } from "../../components/motion/RollingNumber";
import { Photo } from "../../components/ui/Photo";
import { OVEN, PIZZAS } from "../../data/home";
import { PHOTOS } from "../../data/photos";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import "./WoodOven.css";

const formatPrice = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 }).format;

export function WoodOven() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS.motion, () => {
        gsap
          .timeline({ scrollTrigger: { trigger: ".oven__figure", start: "top 88%", end: "center 50%", scrub: 0.8 } })
          // The door opens: a narrow slot in the middle widens to the full arch.
          .fromTo(
            ".oven__frame",
            { clipPath: "inset(18% 34% 0% 34% round 999px 999px 0px 0px)" },
            { clipPath: "inset(0% 0% 0% 0% round 999px 999px 0px 0px)", ease: "none" },
          )
          .fromTo(".oven__frame img", { scale: 1.22 }, { scale: 1, ease: "none" }, 0)
          .fromTo(".oven__glow", { opacity: 0 }, { opacity: 1, ease: "none" }, 0.4);

        gsap.from(".oven__pizza", {
          opacity: 0,
          y: 18,
          duration: 0.7,
          stagger: 0.08,
          ease: EASE.out,
          scrollTrigger: { trigger: ".oven__menu", start: "top 82%", once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="oven" data-surface="dark" aria-labelledby="oven-title">
      <div className="oven__inner container">
        <figure className="oven__figure">
          <div className="oven__glow" aria-hidden="true" />
          <div className="oven__frame" data-cursor="view">
            <Photo photo={PHOTOS.ovenPizza} sizes="(min-width: 64rem) 36vw, 90vw" focus="50% 62%" />
          </div>
        </figure>

        <div className="oven__copy">
          <h2 id="oven-title" className="oven__title">
            {OVEN.title}
          </h2>
          <p className="oven__text">{OVEN.text}</p>

          <dl className="oven__facts">
            {OVEN.facts.map((fact, i) => (
              <div key={fact.label} className="oven__fact">
                <dt className="oven__fact-value numerals">
                  <RollingNumber value={fact.value} delay={i * 0.12} />
                </dt>
                <dd className="oven__fact-label">{fact.label}</dd>
              </div>
            ))}
          </dl>

          <div className="oven__menu">
            <ul className="oven__pizzas" role="list">
              {PIZZAS.map((pizza) => (
                <li key={pizza.name} className="oven__pizza">
                  <span className="oven__line">
                    <span className="oven__name">{pizza.name}</span>
                    <span className="oven__leader" aria-hidden="true" />
                    <span className="oven__price numerals">{formatPrice(pizza.price)}</span>
                  </span>
                  <span className="oven__note">{pizza.note}</span>
                </li>
              ))}
            </ul>
            <Link to="/menu#menu-wood-oven" className="oven__more link-draw">
              All eight wood-fired pizzas, served all day
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
