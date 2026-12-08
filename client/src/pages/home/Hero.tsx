// Ownership: Member 1 (project owner) — UI/UX.
//
// The page's one authored entrance: the dish is first seen through an arched
// doorway (the preloader drew that arch), which then opens to full bleed while
// the photograph settles from a slight zoom and the headline rises line by line.
// Plays once per session; afterwards the hero simply appears.
import { useRef, useState } from "react";
import { preload } from "react-dom";
import { Link } from "react-router-dom";

import { MagneticButton } from "../../components/motion/MagneticButton";
import { Photo } from "../../components/ui/Photo";
import { PHOTOS } from "../../data/photos";
import { archClipPath, FULL_CLIP, getArchRect } from "../../lib/arch";
import { EASE, gsap, MOTION_CONDITIONS, SplitText, useGSAP, type MotionConditions } from "../../lib/gsap";
import { whenIntroDone } from "../../lib/intro";
import "./Hero.css";

const HERO = PHOTOS.heroDarkBowl;
const HERO_SIZES = "100vw";
let playedThisSession = false;

export function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const [playIntro] = useState(() => !playedThisSession);

  // LCP: start fetching the hero photograph as early as React can.
  preload(HERO.src, { as: "image", imageSrcSet: HERO.srcSet, imageSizes: HERO_SIZES, fetchPriority: "high" });

  useGSAP(
    () => {
      const root = rootRef.current;
      const media = root?.querySelector<HTMLElement>(".hero__media");
      const img = media?.querySelector("img");
      const title = root?.querySelector<HTMLElement>(".hero__title");
      const aside = root?.querySelectorAll(".hero__reveal");
      if (!root || !media || !img || !title || !aside) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as MotionConditions;

        if (reduce || !playIntro) {
          playedThisSession = true;
          gsap.set(root, { attr: { "data-intro": "done" } });
          gsap.fromTo([title, ...aside], { autoAlpha: 0 }, { autoAlpha: 1, duration: reduce ? 0.4 : 0.6, stagger: 0.05 });
        } else {
          const rect = root.getBoundingClientRect();
          const arch = getArchRect(rect.width, rect.height);
          const split = SplitText.create(title, { type: "lines", mask: "lines" });
          gsap.set(media, { clipPath: archClipPath(arch, rect.width, rect.height) });
          gsap.set(img, { scale: 1.18 });
          gsap.set(split.lines, { yPercent: 105 });
          gsap.set(aside, { autoAlpha: 0, y: 14 });
          gsap.set(title, { autoAlpha: 1 });

          const timeline = gsap.timeline({
            paused: true,
            onComplete: () => {
              playedThisSession = true;
              root.setAttribute("data-intro", "done");
              gsap.set(media, { clearProps: "clipPath" });
            },
          });
          timeline
            .to(media, { clipPath: FULL_CLIP, duration: 1.35, ease: EASE.inOut })
            .to(img, { scale: 1, duration: 2, ease: EASE.settle }, 0)
            .to(split.lines, { yPercent: 0, duration: 1, ease: EASE.out, stagger: 0.09 }, 0.75)
            .to(aside, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE.out, stagger: 0.08 }, 1.05);

          whenIntroDone().then(() => timeline.play());
          return () => split.revert();
        }
      });

      // Slow parallax as the hero scrolls away (transform only).
      mm.add(MOTION_CONDITIONS.motion, () => {
        gsap.to(img, {
          yPercent: 8,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
        });
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="hero" data-surface="dark" data-intro={playIntro ? "pending" : "done"} aria-labelledby="hero-title">
      <div className="hero__media" data-cursor="view">
        <Photo photo={HERO} sizes={HERO_SIZES} priority focus="50% 68%" />
      </div>
      <div className="hero__veil" aria-hidden="true" />

      <div className="hero__content container">
        <h1 id="hero-title" className="hero__title">
          Come for dinner.
          <br /> Stay for the sunset.
        </h1>
        <div className="hero__aside">
          <p className="hero__lede hero__reveal">
            A restaurant beside the lake in Colombo, with tables at the window and a kitchen that takes its
            ingredients personally. Breakfast through to late supper, here or at your door.
          </p>
          <div className="hero__actions hero__reveal">
            <MagneticButton to="/menu" arrow>
              Order now
            </MagneticButton>
            <Link to="/reserve" className="hero__link link-draw">
              Reserve a table
            </Link>
          </div>
        </div>
      </div>

      <p className="hero__hours label numerals hero__reveal">Open daily · 8.00 – 22.00</p>
    </section>
  );
}
