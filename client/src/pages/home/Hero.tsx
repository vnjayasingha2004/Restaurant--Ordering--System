// Ownership: Member 1 (project owner) — UI/UX.
//
// The page's one authored entrance: eight seconds at a window table as the sky
// over Beira Lake turns from blue to gold. The clip plays once and stops on its
// last frame, so the page settles on the gold. "Lakeside" sits in the dark of
// the table edge with "Stay for the sunset" written across it in the same
// script as the restaurant's signature.
//
// Entrance: the view is first seen through the arched doorway the preloader
// drew, which opens to full bleed as the clip starts; the letters rise into
// place, the script line is written in and the two buttons fade up.
//
// Phones, reduced motion and Save-Data get the last frame as a still photo
// instead of the video (no 2 MB download, no movement).
import { useRef, useState } from "react";
import { preload } from "react-dom";
import { Link } from "react-router-dom";

import duskVideo from "../../assets/video/hero-dusk.mp4";
import { Photo } from "../../components/ui/Photo";
import { PHOTOS } from "../../data/photos";
import { archClipPath, FULL_CLIP, getArchRect } from "../../lib/arch";
import { EASE, gsap, MOTION_CONDITIONS, SplitText, useGSAP, type MotionConditions } from "../../lib/gsap";
import { whenIntroDone } from "../../lib/intro";
import "./Hero.css";

const POSTER = PHOTOS.heroDuskStart;
const STILL = PHOTOS.heroDuskEnd;
/** The 16:9 frame is cropped to cover, so on a tall phone it renders far wider than the screen. */
const HERO_SIZES = "max(100vw, 178vh)";
const VIDEO_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";
const FINE_POINTER = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
let playedThisSession = false;

type NetworkInfo = { saveData?: boolean };

function canPlayVideo() {
  if (typeof window === "undefined") return false;
  const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection;
  if (connection?.saveData) return false;
  return window.matchMedia(VIDEO_QUERY).matches;
}

export function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playIntro] = useState(() => !playedThisSession);
  const [withVideo] = useState(canPlayVideo);

  // LCP: the first frame (or the still) is fetched as early as React can.
  const first = withVideo ? POSTER : STILL;
  preload(first.src, { as: "image", imageSrcSet: first.srcSet, imageSizes: HERO_SIZES, fetchPriority: "high" });

  useGSAP(
    () => {
      const root = rootRef.current;
      const media = root?.querySelector<HTMLElement>(".hero__media");
      const view = root?.querySelector<HTMLElement>(".hero__view");
      const word = root?.querySelector<HTMLElement>(".hero__word-art");
      const wordParts = root?.querySelectorAll<HTMLElement>(".hero__word-part");
      const script = root?.querySelector<HTMLElement>(".hero__script");
      const actions = root?.querySelector<HTMLElement>(".hero__actions");
      if (!root || !media || !view || !word || !wordParts?.length || !script || !actions) return;

      const startVideo = () => {
        const video = videoRef.current;
        if (!video) return;
        // If the browser blocks autoplay, the poster simply stays.
        video.play().catch(() => {});
      };

      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as MotionConditions;

        if (reduce || !playIntro) {
          playedThisSession = true;
          gsap.set(root, { attr: { "data-intro": "done" } });
          gsap.fromTo([word, script, actions], { autoAlpha: 0 }, { autoAlpha: 1, duration: reduce ? 0.4 : 0.6, stagger: 0.05 });
          if (!reduce) startVideo();
          return;
        }

        const rect = root.getBoundingClientRect();
        const arch = getArchRect(rect.width, rect.height);
        // Split each half on its own so "Lake" / "side" can still stack on phones.
        // The heading already carries the full name for screen readers.
        const split = SplitText.create(wordParts, { type: "chars", aria: "none" });
        gsap.set(media, { clipPath: archClipPath(arch, rect.width, rect.height) });
        gsap.set(view, { scale: 1.18 });
        gsap.set(split.chars, { yPercent: 55, autoAlpha: 0, filter: "blur(14px)" });
        gsap.set(script, { clipPath: "inset(-30% 100% -30% -6%)" });
        gsap.set([word, script], { autoAlpha: 1 });

        const timeline = gsap.timeline({
          paused: true,
          onStart: startVideo,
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
          .to(view, { scale: 1, duration: 2.4, ease: EASE.settle }, 0)
          .to(
            split.chars,
            { yPercent: 0, autoAlpha: 1, filter: "blur(0px)", duration: 1.1, ease: EASE.out, stagger: 0.045 },
            0.9,
          )
          // The pen writes the line left to right, like the signature.
          .to(script, { clipPath: "inset(-30% 0% -30% -6%)", duration: 1.2, ease: EASE.inOut }, 1.5)
          .fromTo(actions, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE.out }, 1.3);

        whenIntroDone().then(() => timeline.play());
        return () => split.revert();
      });

      // Depth on scroll: the view drifts down, the word lifts away faster.
      mm.add(MOTION_CONDITIONS.motion, () => {
        const scrub = { trigger: root, start: "top top", end: "bottom top", scrub: true };
        gsap.to(view, { yPercent: 8, ease: "none", scrollTrigger: scrub });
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
        {withVideo ? (
          <video
            ref={videoRef}
            className="hero__view"
            src={duskVideo}
            poster={POSTER.src}
            width={POSTER.width}
            height={POSTER.height}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
          />
        ) : (
          <Photo photo={STILL} sizes={HERO_SIZES} priority className="hero__view" />
        )}
        <div className="hero__veil" aria-hidden="true" />
        <div className="hero__stage">
          <h1 id="hero-title" className="hero__word">
            <span className="hero__word-art" aria-hidden="true">
              <span className="hero__word-part">Lake</span>
              <span className="hero__word-part">side</span>
            </span>
            <span className="visually-hidden">Lakeside Restaurant. Come for dinner, stay for the sunset.</span>
          </h1>
          <p className="hero__script" aria-hidden="true">
            Stay for the sunset
          </p>
        </div>
        <div className="hero__actions">
          <Link className="button" to="/menu">
            Order now
          </Link>
          <Link className="button button--ghost" to="/reserve">
            Reserve a table
          </Link>
        </div>
      </div>
    </section>
  );
}
