// Ownership: Member 1 (project owner) — UI/UX.
//
// Sticky category bar under the header. The section under the bar is marked
// current (ScrollTrigger), a hairline slides to it (transform only), and on
// narrow screens the bar scrolls sideways to keep it in view. Clicking glides
// there with Lenis and moves focus to the section heading.
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { EASE, gsap, ScrollTrigger, useGSAP } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import type { MenuCategory } from "../../types/menu";
import { sectionId } from "./menuLoader";

/** Header + this bar: where a section's top sits once scrolled to. */
function stickyOffset(nav: HTMLElement | null): number {
  const header = document.querySelector<HTMLElement>(".site-header");
  return (header?.offsetHeight ?? 0) + (nav?.offsetHeight ?? 0);
}

/** A third of the way down the space below the bar. */
function readingLine(nav: HTMLElement | null): number {
  const offset = stickyOffset(nav);
  return Math.round(offset + (window.innerHeight - offset) / 3);
}

export function CategoryNav({ categories }: { categories: MenuCategory[] }) {
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(categories[0]?.id ?? "");
  const lenis = useLenis();
  const idsKey = categories.map((category) => category.id).join(",");
  const { hash } = useLocation();

  // Arriving from a link like /menu#menu-wood-oven or /menu#jaffna-crab-curry:
  // the menu loads after the page, so jump there once the dishes are in.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target?.closest(".menu-sections")) return;
    // Wait for the page change (view transition, scroll reset) to settle, then
    // let Lenis measure the element itself, so its idea of the scroll is used.
    const timer = window.setTimeout(() => {
      const offset = -stickyOffset(navRef.current) - 16;
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(target, { offset, immediate: true, force: true });
      } else {
        window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY + offset);
      }
      // Reveals were measured before the jump: re-measure so they fire here.
      ScrollTrigger.refresh();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [hash, lenis, idsKey]);

  // Which section is under the bar.
  useGSAP(
    () => {
      const triggers = categories.map((category, index) =>
        ScrollTrigger.create({
          trigger: `#${sectionId(category.id)}`,
          // Current once its heading is well into view, not only when it
          // touches the bar: that is the section the eye is on.
          start: () => `top ${readingLine(navRef.current)}px`,
          end: () => `bottom ${readingLine(navRef.current)}px`,
          onToggle: (self) => {
            if (self.isActive) setActive(category.id);
            // Back above the first section: the first stays current.
            else if (index === 0 && self.direction < 0) setActive(category.id);
          },
        }),
      );
      return () => triggers.forEach((trigger) => trigger.kill());
    },
    { dependencies: [idsKey], revertOnUpdate: true },
  );

  // Slide the hairline under the current link; keep that link in view.
  useGSAP(
    () => {
      const list = listRef.current;
      const indicator = indicatorRef.current;
      const link = list?.querySelector<HTMLElement>(`[data-category="${active}"]`);
      if (!list || !indicator || !link) return;

      const place = (immediate: boolean) => {
        const props = { x: link.offsetLeft, scaleX: link.offsetWidth };
        if (immediate) gsap.set(indicator, props);
        else gsap.to(indicator, { ...props, duration: 0.45, ease: EASE.inOut, overwrite: true });
      };
      const reduce = matchesMedia(MEDIA.reducedMotion);
      place(reduce || gsap.getProperty(indicator, "scaleX") === 1);

      const left = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
      list.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });

      const onResize = () => place(true);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    },
    { dependencies: [active, idsKey] },
  );

  const go = (event: React.MouseEvent<HTMLAnchorElement>, categoryId: string) => {
    const target = document.getElementById(sectionId(categoryId));
    if (!target) return;
    event.preventDefault();
    // Lenis's own anchor handling (document level) would scroll again without the offset.
    event.stopPropagation();
    const offset = -stickyOffset(navRef.current);
    const focusHeading = () => target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    if (lenis && !matchesMedia(MEDIA.reducedMotion)) {
      lenis.scrollTo(target, { offset, duration: 1.1, onComplete: focusHeading });
    } else {
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + offset });
      focusHeading();
    }
    setActive(categoryId);
  };

  return (
    <nav ref={navRef} className="menu-nav" aria-label="Menu sections">
      <div className="menu-nav__inner container">
        <ul ref={listRef} className="menu-nav__list" role="list">
          {categories.map((category) => (
            <li key={category.id}>
              <a
                href={`#${sectionId(category.id)}`}
                className="menu-nav__link label"
                data-category={category.id}
                aria-current={category.id === active ? "true" : undefined}
                onClick={(event) => go(event, category.id)}
              >
                {category.name}
              </a>
            </li>
          ))}
          <li className="menu-nav__indicator-track" aria-hidden="true">
            <span ref={indicatorRef} className="menu-nav__indicator" />
          </li>
        </ul>
      </div>
    </nav>
  );
}
