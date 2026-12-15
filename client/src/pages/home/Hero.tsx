// Ownership: Member 1 (project owner) — UI/UX.
//
// The page's one authored entrance. The type is the design: a huge "Lakeside"
// stands behind the bowl, and the chillies and herbs come up through the
// letters. That depth is two copies of the same photograph: the full one at the
// back, the word over it, then a second copy cut to the bowl's outline
// (src/assets/hero-bowl-mask.svg) on top. "Stay for the sunset" is written
// across the front in the same script as the restaurant's signature.
//
// Entrance: the dish is first seen through the arched doorway the preloader
// drew, which opens to full bleed; the letters rise out from behind the bowl
// and come into focus; then the script line is written in. Plays once per
// session. Afterwards: scroll and pointer move the word and the bowl at
// different speeds, so they read as separate planes.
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
/** Must match --focus-x / --focus-y in Hero.css (the mask and type use them too). */
const HERO_FOCUS = "50% 64%";
const FINE_POINTER = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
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
      const photos = root?.querySelectorAll<HTMLImageElement>(".hero__photo");
      const word = root?.querySelector<HTMLElement>(".hero__word-art");
      const wordParts = root?.querySelectorAll<HTMLElement>(".hero__word-part");
      const script = root?.querySelector<HTMLElement>(".hero__script");
      const aside = root?.querySelectorAll(".hero__reveal");
      if (!root || !media || !photos?.length || !word || !wordParts?.length || !script || !aside) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as MotionConditions;

        if (reduce || !playIntro) {
          playedThisSession = true;
          gsap.set(root, { attr: { "data-intro": "done" } });
          gsap.fromTo([word, script, ...aside], { autoAlpha: 0 }, { autoAlpha: 1, duration: reduce ? 0.4 : 0.6, stagger: 0.05 });
          return;
        }

        const rect = root.getBoundingClientRect();
        const arch = getArchRect(rect.width, rect.height);
        // Split each half on its own so "Lake" / "side" can still stack on phones.
        // The heading already carries the full name for screen readers.
        const split = SplitText.create(wordParts, { type: "chars", aria: "none" });
        gsap.set(media, { clipPath: archClipPath(arch, rect.width, rect.height) });
        gsap.set(photos, { scale: 1.18 });
        // Letters wait below their line, behind the bowl, out of focus.
        gsap.set(split.chars, { yPercent: 55, autoAlpha: 0, filter: "blur(14px)" });
        gsap.set(script, { clipPath: "inset(-30% 100% -30% -6%)" });
        gsap.set(aside, { autoAlpha: 0, y: 14 });
        gsap.set([word, script], { autoAlpha: 1 });

        const timeline = gsap.timeline({
          paused: true,
          onComplete: () => {
            playedThisSession = true;
            root.setAttribute("data-intro", "done");
            gsap.set(media, { clearProps: "clipPath" });
            gsap.set(script, { clearProps: "clipPath" });
            gsap.set(split.chars, { clearProps: "filter" });
          },
        });
        timeline
          .to(media, { clipPath: FULL_CLIP, duration: 1.35, ease: EASE.inOut })
          .to(photos, { scale: 1, duration: 2, ease: EASE.settle }, 0)
          .to(
            split.chars,
            { yPercent: 0, autoAlpha: 1, filter: "blur(0px)", duration: 1.1, ease: EASE.out, stagger: 0.045 },
            0.6,
          )
          // The pen writes the line left to right, like the signature.
          .to(script, { clipPath: "inset(-30% 0% -30% -6%)", duration: 1.2, ease: EASE.inOut }, 1.15)
          .to(aside, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE.out, stagger: 0.08 }, 1.4);

        whenIntroDone().then(() => timeline.play());
        return () => split.revert();
      });

      // Depth on scroll: the photograph drifts down, the word lifts away faster.
      mm.add(MOTION_CONDITIONS.motion, () => {
        const scrub = { trigger: root, start: "top top", end: "bottom top", scrub: true };
        gsap.to(photos, { yPercent: 8, ease: "none", scrollTrigger: scrub });
        gsap.to(word, { yPercent: -35, ease: "none", scrollTrigger: { ...scrub } });
        gsap.to(script, { yPercent: -60, ease: "none", scrollTrigger: { ...scrub } });
      });

      // Depth under the pointer: the word and the script slide a few pixels in
      // opposite directions. Fine pointers only; nothing on touch.
      mm.add(FINE_POINTER, () => {
        const wordX = gsap.quickTo(word, "x", { duration: 0.9, ease: EASE.out });
        const wordY = gsap.quickTo(word, "y", { duration: 0.9, ease: EASE.out });
        const scriptX = gsap.quickTo(script, "x", { duration: 0.9, ease: EASE.out });
        const onMove = (event: PointerEvent) => {
          const box = root.getBoundingClientRect();
          const dx = (event.clientX - box.left) / box.width - 0.5;
          const dy = (event.clientY - box.top) / box.height - 0.5;
          wordX(dx * -18);
          wordY(dy * -10);
          scriptX(dx * 12);
        };
        const onLeave = () => {
          wordX(0);
          wordY(0);
          scriptX(0);
        };
        root.addEventListener("pointermove", onMove);
        root.addEventListener("pointerleave", onLeave);
        return () => {
          root.removeEventListener("pointermove", onMove);
          root.removeEventListener("pointerleave", onLeave);
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="hero" data-surface="dark" data-intro={playIntro ? "pending" : "done"} aria-labelledby="hero-title">
      <div className="hero__media" data-cursor="view">
        <Photo photo={HERO} sizes={HERO_SIZES} priority focus={HERO_FOCUS} className="hero__photo" />
        <div className="hero__stage">
          <h1 id="hero-title" className="hero__word">
            <span className="hero__word-art" aria-hidden="true">
              <span className="hero__word-part">Lake</span>
              <span className="hero__word-part">side</span>
            </span>
            <span className="visually-hidden">Lakeside Restaurant. Come for dinner, stay for the sunset.</span>
          </h1>
        </div>
        <Photo photo={HERO} sizes={HERO_SIZES} priority focus={HERO_FOCUS} decorative className="hero__photo hero__photo--front" />
        <p className="hero__script" aria-hidden="true">
          Stay for the sunset
        </p>
      </div>
      <div className="hero__veil" aria-hidden="true" />

      <div className="hero__content container">
        <p className="hero__lede hero__reveal">Sri Lankan cooking beside the lake in Colombo, from breakfast to late supper.</p>
        <div className="hero__actions hero__reveal">
          <MagneticButton to="/menu" arrow>
            Order now
          </MagneticButton>
          <Link to="/reserve" className="hero__link link-draw">
            Reserve a table
          </Link>
        </div>
      </div>
    </section>
  );
}
