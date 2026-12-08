// Ownership: Member 1 (project owner) — UI/UX.
//
// The restaurant: the room by the lake, the kitchen and the tasting menu,
// and four promises the house keeps. The story's words light up as you read down, like a lamp
// carried along the line (scrubbed to scroll, so it never runs ahead of you).
import { useRef } from "react";

import { Photo } from "../../components/ui/Photo";
import { PRINCIPLES, STORY } from "../../data/home";
import { PHOTOS } from "../../data/photos";
import { gsap, MOTION_CONDITIONS, SplitText, useGSAP } from "../../lib/gsap";
import "./Story.css";

export function Story() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const copy = root?.querySelector<HTMLElement>(".story__copy");
      const image = root?.querySelector<HTMLElement>(".story__photo img");
      if (!root || !copy || !image) return;
      const mm = gsap.matchMedia();

      mm.add(MOTION_CONDITIONS.motion, () => {
        const split = SplitText.create(copy.querySelectorAll("p"), {
          type: "words",
          wordsClass: "story__word",
          autoSplit: true,
          onSplit: (self) =>
            gsap.fromTo(
              self.words,
              { opacity: 0.16 },
              {
                opacity: 1,
                ease: "none",
                stagger: 0.1,
                scrollTrigger: { trigger: copy, start: "top 78%", end: "bottom 52%", scrub: 0.6 },
              },
            ),
        });

        // The photograph drifts a little slower than the page inside its arch.
        const drift = gsap.fromTo(
          image,
          { yPercent: -6 },
          { yPercent: 6, ease: "none", scrollTrigger: { trigger: root, start: "top bottom", end: "bottom top", scrub: true } },
        );

        return () => {
          split.revert();
          drift.scrollTrigger?.kill();
          drift.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} id="story" className="story" aria-labelledby="story-title">
      <div className="story__inner container">
        <h2 id="story-title" className="story__title">
          {STORY.title}
        </h2>

        <div className="story__copy">
          {STORY.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>

        <figure className="story__photo">
          <Photo photo={PHOTOS.tastingCourse} sizes="(min-width: 64rem) 28vw, 80vw" focus="50% 62%" />
        </figure>

        <ol className="story__rules" aria-label="What we promise">
          {PRINCIPLES.map((rule, index) => (
            <li key={rule.title} className="story__rule">
              <span className="story__number numerals" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="story__rule-title">{rule.title}</h3>
              <p className="story__rule-text">{rule.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
