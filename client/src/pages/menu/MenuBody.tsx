// Ownership: Member 1 (project owner) — UI/UX.
//
// The menu once it has loaded: the service board with its meal tabs, the
// most-ordered dishes, the heat key, then the listing (sticky category bar and sections), with the dish
// dialog and basket on top. The listing is keyed by meal, so choosing another
// meal brings its dishes in fresh: each card's frame opens from the bottom
// while the photo settles from a slight zoom.
import { useCallback, useMemo, useRef, useState } from "react";

import { EASE, Flip, gsap, MOTION_CONDITIONS, ScrollTrigger, useGSAP } from "../../lib/gsap";
import { makeCartLine, useCart } from "../../providers/cart";
import type { MealPeriod, MenuCategory, MenuItem, MenuResponse } from "../../types/menu";
import { SpiceKey } from "../home/SpiceKey";
import { CartBar, CartDrawer } from "./Cart";
import { CategoryNav } from "./CategoryNav";
import { ItemDialog } from "./ItemDialog";
import { MealBoard } from "./MealBoard";
import { MenuSection, type OpenDish } from "./MenuSection";
import { PopularStrip } from "./PopularStrip";

/** A tab can jump past dozens of dishes at once. They share half a second, so the last one isn't left waiting. */
const spread = (count: number, step: number) => Math.min(step, 0.5 / count);

type Selected = { item: MenuItem; flipState: Flip.FlipState | null };

type ListingProps = {
  categories: MenuCategory[];
  activePeriod: MealPeriod | null;
  onOpen: OpenDish;
  onQuickAdd: (item: MenuItem) => void;
};

function Listing({ categories, activePeriod, onOpen, onQuickAdd }: ListingProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as { reduce: boolean };
        const frames = gsap.utils.toArray<HTMLElement>(".menu-card__media");
        const rows = gsap.utils.toArray<HTMLElement>(".menu-row");
        if (reduce) {
          gsap.set([...frames, ...rows], { opacity: 0 });
          ScrollTrigger.batch([...frames, ...rows], {
            start: "top 92%",
            once: true,
            onEnter: (batch) => gsap.to(batch, { opacity: 1, duration: 0.4, stagger: spread(batch.length, 0.04), ease: "none" }),
          });
          return;
        }
        gsap.set(frames, { clipPath: "inset(100% 0% 0% 0%)" });
        ScrollTrigger.batch(frames, {
          start: "top 92%",
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: 1,
              stagger: spread(batch.length, 0.09),
              ease: EASE.inOut,
              clearProps: "clipPath",
            });
            gsap.fromTo(
              batch.map((frame) => frame.querySelector("img")),
              { scale: 1.18 },
              { scale: 1, duration: 1.4, stagger: spread(batch.length, 0.09), ease: EASE.out, clearProps: "transform" },
            );
          },
        });
        // The printed list sets itself line by line, like type being laid.
        gsap.set(rows, { opacity: 0, y: 12 });
        ScrollTrigger.batch(rows, {
          start: "top 94%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, stagger: spread(batch.length, 0.05), ease: EASE.out, clearProps: "transform" }),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  if (categories.length === 0) {
    return <p className="menu-empty container">Nothing is being served just now. Please check back shortly.</p>;
  }

  return (
    <div ref={rootRef}>
      <CategoryNav categories={categories} />
      <div className="menu-sections container">
        {categories.map((category) => (
          <MenuSection
            key={category.id}
            category={category}
            onOpen={onOpen}
            onQuickAdd={onQuickAdd}
            activePeriod={activePeriod}
          />
        ))}
      </div>
    </div>
  );
}

export function MenuBody({ menu }: { menu: MenuResponse }) {
  const { add } = useCart();
  const [selected, setSelected] = useState<Selected | null>(null);

  const soldOutIds = useMemo(
    () =>
      new Set(menu.categories.flatMap((category) => category.items.filter((item) => item.isSoldOut).map((item) => item.id))),
    [menu],
  );

  const open = useCallback<OpenDish>((item, image) => {
    setSelected({ item, flipState: image ? Flip.getState(image) : null });
  }, []);
  const quickAdd = useCallback((item: MenuItem) => add(makeCartLine(item, [], 1)), [add]);
  const closed = useCallback(() => setSelected(null), []);

  return (
    <div className="menu-body">
      <div className="container">
        <MealBoard activePeriod={menu.activePeriod} nextPeriod={menu.nextPeriod} period={menu.period} />
        <PopularStrip categories={menu.categories} onOpen={open} />
        <SpiceKey compact />
      </div>

      <Listing
        key={menu.period}
        categories={menu.categories}
        activePeriod={menu.activePeriod}
        onOpen={open}
        onQuickAdd={quickAdd}
      />

      {selected && (
        <ItemDialog
          key={selected.item.id}
          item={selected.item}
          flipState={selected.flipState}
          onClosed={closed}
          activePeriod={menu.activePeriod}
        />
      )}
      <CartBar />
      <CartDrawer activePeriod={menu.activePeriod} soldOutIds={soldOutIds} />
    </div>
  );
}
