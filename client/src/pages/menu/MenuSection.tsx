// Ownership: Member 1 (project owner) — UI/UX.
//
// One category. Dishes with a photograph are cards; dishes without one are set
// as a printed list underneath (name, dotted leader, price), the way a real
// menu runs on after its pictures. Both open the same detail dialog.
//
// Beside the heading: a short note, how many dishes and when they are served.
// A dish the server marks as popular (or as this guest's usual) gets a label.
//
// Cards: the photo is revealed on enter (MenuBody), lifts and zooms on hover
// (CSS, fine pointers only). Sold out: greyed, a "Sold out" ribbon, no add
// button and no detail dialog. From a meal that isn't on now: readable and
// openable, but instead of an add button it says when it can be ordered.
//
// Phones: a card is a short row, with a small photo beside the name, spice, price
// and add button. The description waits in the dialog (Menu.css, "Phones").
import { useEffect, useRef, useState } from "react";

import { CheckIcon, PlusIcon } from "../../components/ui/icons";
import { hasTallPhoto } from "../../data/menuPhotos";
import { SECTION_NOTES } from "../../data/menuSections";
import { formatLkr } from "../../lib/price";
import { SERVICE_HOURS } from "../../services/menuService";
import { canOrderNow, type MealPeriod, type MenuCategory, type MenuItem } from "../../types/menu";
import { DishMarks } from "./DishMarks";
import { flipId, sectionId } from "./menuLoader";

export type OpenDish = (item: MenuItem, image: HTMLElement | null) => void;

type ItemProps = {
  item: MenuItem;
  onOpen: OpenDish;
  onQuickAdd: (item: MenuItem) => void;
  activePeriod: MealPeriod | null;
};

/** "From 17.00" for a dish whose meal isn't on now. */
function LaterNote({ item, className }: { item: MenuItem; className: string }) {
  if (item.mealPeriod === "all_day") return null;
  return <span className={`${className} label numerals`}>From {SERVICE_HOURS[item.mealPeriod].from}</span>;
}

/** Add straight away when there is nothing to choose; otherwise open the dialog. */
function AddButton({
  item,
  onOpen,
  onQuickAdd,
  image,
}: Omit<ItemProps, "activePeriod"> & { image: () => HTMLElement | null }) {
  const [added, setAdded] = useState(false);
  const hasChoices = item.optionGroups.length > 0;

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1400);
    return () => window.clearTimeout(timer);
  }, [added]);

  return (
    <button
      type="button"
      className="dish-add"
      data-added={added ? "true" : undefined}
      aria-label={hasChoices ? `Choose options for ${item.name}` : `Add ${item.name} to your order`}
      onClick={() => {
        if (hasChoices) return onOpen(item, image());
        onQuickAdd(item);
        setAdded(true);
      }}
    >
      <PlusIcon className="dish-add__plus" />
      <CheckIcon className="dish-add__check" />
    </button>
  );
}

/** Why a dish stands out, from the server's order counts. Personal beats weekly beats staff pick. */
function popularityLabel(item: MenuItem): string | null {
  if (item.isMostOrderedByYou) return "You order this often";
  if (item.bestSellerRank === 1) return "Best seller this week";
  if (item.bestSellerRank !== null && item.bestSellerRank <= 5) return "Popular this week";
  if (item.isHouseFavorite) return "House favourite";
  return null;
}

/** "Served all day" or "Dinner, 17.00 – 23.55", from the dishes in the section. */
function servedWhen(category: MenuCategory): string {
  const meal = category.items.map((item) => item.mealPeriod).find((period) => period !== "all_day");
  if (!meal) return "Served all day";
  const hours = SERVICE_HOURS[meal];
  return `${hours.name}, ${hours.from} – ${hours.until}`;
}

type Wide = "half" | "full";

/**
 * On the three-column grid a section shouldn't end on a half-empty row. With
 * one card over, a card takes the whole row; with two over, one card takes two
 * columns. Drinks are shot upright and would be cut by a wide frame, so the
 * first dish with a normal photo is the one that grows.
 */
function wideCard(items: MenuItem[]): { index: number; wide: Wide } | null {
  const over = items.length % 3;
  if (over === 0) return null;
  const index = items.findIndex((item) => !hasTallPhoto(item.id));
  if (index === -1) return null;
  return { index, wide: over === 1 ? "full" : "half" };
}

function Price({ item }: { item: MenuItem }) {
  return <span className="dish-price numerals">{formatLkr(item.price)}</span>;
}

function MenuCard({ item, onOpen, onQuickAdd, activePeriod, wide }: ItemProps & { wide: Wide | null }) {
  const imageRef = useRef<HTMLImageElement>(null);
  // Drawn wide, the photo has a different shape from the dialog's, so it opens without flying across.
  // The same goes for an upright drink photo in a phone row.
  const tall = hasTallPhoto(item.id);
  const image = () => {
    const reshaped = (wide && window.matchMedia("(min-width: 82rem)").matches) || (tall && !window.matchMedia("(min-width: 48rem)").matches);
    return reshaped ? null : imageRef.current;
  };
  const orderable = canOrderNow(item, activePeriod);
  const label = popularityLabel(item);

  return (
    <article
      id={item.id}
      className="menu-card"
      data-sold-out={item.isSoldOut ? "true" : undefined}
      data-later={!item.isSoldOut && !orderable ? "true" : undefined}
      data-tall={tall ? "true" : undefined}
    >
      <div className="menu-card__media">
        <img
          ref={imageRef}
          src={item.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          data-flip-id={flipId(item)}
        />
        {item.isSoldOut ? (
          <span className="menu-card__ribbon label">Sold out</span>
        ) : (
          label && <span className="menu-card__badge label">{label}</span>
        )}
      </div>
      <div className="menu-card__body">
        {!item.isSoldOut && label && <span className="menu-card__tag label">{label}</span>}
        <h3 className="menu-card__name">
          {item.isSoldOut ? (
            item.name
          ) : (
            <button type="button" className="menu-card__open" onClick={() => onOpen(item, image())}>
              {item.name}
            </button>
          )}
        </h3>
        <DishMarks item={item} />
        <p className="menu-card__description">{item.description}</p>
        <div className="menu-card__foot">
          <Price item={item} />
          {item.isSoldOut ? (
            <span className="menu-card__status label">Back tomorrow</span>
          ) : orderable ? (
            <AddButton item={item} onOpen={onOpen} onQuickAdd={onQuickAdd} image={image} />
          ) : (
            <LaterNote item={item} className="menu-card__status" />
          )}
        </div>
      </div>
    </article>
  );
}

function MenuRow({ item, onOpen, onQuickAdd, activePeriod }: ItemProps) {
  const orderable = canOrderNow(item, activePeriod);
  const label = popularityLabel(item);
  return (
    <article
      id={item.id}
      className="menu-row"
      data-sold-out={item.isSoldOut ? "true" : undefined}
      data-later={!item.isSoldOut && !orderable ? "true" : undefined}
    >
      <div className="menu-row__line">
        <h3 className="menu-row__name">
          {item.isSoldOut ? (
            item.name
          ) : (
            <button type="button" className="menu-row__open" onClick={() => onOpen(item, null)}>
              {item.name}
            </button>
          )}
        </h3>
        <DishMarks item={item} />
        {!item.isSoldOut && label && <span className="menu-row__badge label">{label}</span>}
        <span className="menu-row__leader" aria-hidden="true" />
        {item.isSoldOut ? <span className="menu-row__status label">Sold out</span> : <Price item={item} />}
      </div>
      <div className="menu-row__more">
        <p className="menu-row__description">{item.description}</p>
        {orderable ? (
          <AddButton item={item} onOpen={onOpen} onQuickAdd={onQuickAdd} image={() => null} />
        ) : (
          !item.isSoldOut && <LaterNote item={item} className="menu-row__status" />
        )}
      </div>
    </article>
  );
}

type MenuSectionProps = {
  category: MenuCategory;
  onOpen: OpenDish;
  onQuickAdd: (item: MenuItem) => void;
  activePeriod: MealPeriod | null;
};

export function MenuSection({ category, onOpen, onQuickAdd, activePeriod }: MenuSectionProps) {
  const id = sectionId(category.id);
  const pictured = category.items.filter((item) => item.imageUrl);
  const listed = category.items.filter((item) => !item.imageUrl);
  const grown = wideCard(pictured);
  const note = SECTION_NOTES[category.id];

  return (
    <section id={id} className="menu-section" aria-labelledby={`${id}-title`}>
      <div className="menu-section__head">
        <h2 id={`${id}-title`} className="menu-section__title" tabIndex={-1}>
          {category.name}
        </h2>
        {note && <p className="menu-section__note">{note}</p>}
        <p className="menu-section__facts label numerals">
          <span>{category.items.length === 1 ? "1 dish" : `${category.items.length} dishes`}</span>
          <span>{servedWhen(category)}</span>
        </p>
      </div>
      <div className="menu-section__body">
        {pictured.length > 0 && (
          <ul className="menu-grid" role="list">
            {pictured.map((item, index) => (
              <li key={item.id} data-wide={grown?.index === index ? grown.wide : undefined}>
                <MenuCard
                  item={item}
                  onOpen={onOpen}
                  onQuickAdd={onQuickAdd}
                  activePeriod={activePeriod}
                  wide={grown?.index === index ? grown.wide : null}
                />
              </li>
            ))}
          </ul>
        )}
        {listed.length > 0 && (
          <ul className="menu-list" role="list">
            {listed.map((item) => (
              <li key={item.id}>
                <MenuRow item={item} onOpen={onOpen} onQuickAdd={onQuickAdd} activePeriod={activePeriod} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
