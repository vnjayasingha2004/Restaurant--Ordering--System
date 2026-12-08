// Ownership: Member 1 (project owner) — UI/UX.
//
// The day: breakfast → lunch → dinner → all day, with each meal's hours and
// three dishes that belong to it alone. (This is the only place on Home that
// lists the services; the footer repeats just the hours.)
// Wide screens with motion: the section pins and each meal's photograph wipes
// up over the last (scrubbed to the scroll); the words swap with a short blur
// crossfade. Everywhere else (mobile, reduced motion, no JS) it is a plain
// stack of four chapters — the default markup, so nothing depends on JS.
import { useRef } from "react";
import { Link } from "react-router-dom";

import { Photo } from "../../components/ui/Photo";
import { SERVICES } from "../../data/home";
import { gsap, ScrollTrigger, useGSAP } from "../../lib/gsap";
import "./DayChapters.css";

const PINNED_QUERY = "(min-width: 64rem) and (prefers-reduced-motion: no-preference)";

export function DayChapters() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add(PINNED_QUERY, () => {
        const stage = root.querySelector<HTMLElement>(".chapters__stage");
        const chapters = gsap.utils.toArray<HTMLElement>(".chapter", root);
        const marks = gsap.utils.toArray<HTMLElement>(".chapters__mark", root);
        const progressBar = root.querySelector<HTMLElement>(".chapters__progress");
        if (!stage || !progressBar) return;

        root.dataset.mode = "pinned";
        root.dataset.header = "clear"; // stage is composed around the header
        let active = -1;
        const setActive = (index: number) => {
          if (index === active) return;
          active = index;
          chapters.forEach((chapter, i) => chapter.toggleAttribute("data-active", i === index));
          marks.forEach((mark, i) => mark.toggleAttribute("data-active", i === index));
        };
        setActive(0);

        const photos = chapters.map((chapter) => chapter.querySelector<HTMLElement>(".chapter__photo"));
        const images = chapters.map((chapter) => chapter.querySelector<HTMLElement>(".chapter__photo img"));
        gsap.set(photos.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
        gsap.set(images.slice(1), { scale: 1.15 });

        const timeline = gsap.timeline({ defaults: { ease: "none" } });
        for (let i = 1; i < chapters.length; i++) {
          const at = i - 1;
          timeline
            .to(photos[i], { clipPath: "inset(0% 0% 0% 0%)", duration: 1 }, at)
            .to(images[i], { scale: 1, duration: 1 }, at)
            .to(images[i - 1], { scale: 1.06, yPercent: -4, duration: 1 }, at);
        }
        timeline.fromTo(progressBar, { scaleX: 1 / chapters.length }, { scaleX: 1, duration: chapters.length - 1 }, 0);

        const trigger = ScrollTrigger.create({
          trigger: stage,
          start: "top top",
          end: () => `+=${(chapters.length - 1) * window.innerHeight}`,
          pin: true,
          scrub: 0.5,
          animation: timeline,
          invalidateOnRefresh: true,
          // Swap the words when a photograph is more than half way in.
          onUpdate: (self) => setActive(Math.min(chapters.length - 1, Math.round(self.progress * (chapters.length - 1)))),
        });

        return () => {
          trigger.kill();
          delete root.dataset.mode;
          delete root.dataset.header;
          chapters.forEach((chapter) => chapter.removeAttribute("data-active"));
          marks.forEach((mark) => mark.removeAttribute("data-active"));
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="chapters" data-surface="dark" aria-labelledby="chapters-title">
      <div className="chapters__stage">
        <header className="chapters__head container">
          <h2 id="chapters-title" className="chapters__title">
            The menu changes with the day.
          </h2>
          <Link to="/menu" className="chapters__more link-draw">
            See what's cooking now
          </Link>
          <div className="chapters__marks" aria-hidden="true">
            <span className="chapters__track">
              <span className="chapters__progress" />
            </span>
            {SERVICES.map((service) => (
              <p key={service.id} className="chapters__mark">
                <span>{service.name}</span>
                <span className="numerals">{service.hours.split(" ")[0]}</span>
              </p>
            ))}
          </div>
        </header>

        <div className="chapters__items">
          {SERVICES.map((service) => (
            <article key={service.id} className="chapter" aria-labelledby={`chapter-${service.id}`}>
              <figure className="chapter__photo">
                <Photo photo={service.photo} sizes="(min-width: 64rem) 58vw, 100vw" focus="50% 50%" />
              </figure>
              <div className="chapter__text">
                <p className="chapter__sinhala sinhala" lang="si">
                  {service.sinhala}
                </p>
                <h3 id={`chapter-${service.id}`} className="chapter__name">
                  {service.name}
                </h3>
                <p className="chapter__hours label numerals">{service.hours}</p>
                <p className="chapter__intro">{service.intro}</p>
                <ul className="chapter__dishes">
                  {service.dishes.map((dish) => (
                    <li key={dish.name}>
                      <span className="chapter__dish">{dish.name}</span> <span className="chapter__note">{dish.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
