// Ownership: Member 1 (project owner) — UI/UX.
//
// One category. Dishes with a photograph are cards; dishes without one are set
// as a printed list underneath (name, dotted leader, price), the way a real
// menu runs on after its pictures. Both open the same detail dialog.
//
// Cards: the photo is revealed on enter (MenuBody), lifts and zooms on hover
// (CSS, fine pointers only). Sold out: greyed, a "Sold out" ribbon, no add
// button and no detail dialog. From a meal that isn't on now: readable and
// openable, but instead of an add button it says when it can be ordered.
import { useEffect, useRef, useState } from "react";

import { CheckIcon, PlusIcon } from "../../components/ui/icons";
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

function Price({ item }: { item: MenuItem }) {
  return <span className="dish-price numerals">{formatLkr(item.price)}</span>;
}

function MenuCard({ item, onOpen, onQuickAdd, activePeriod }: ItemProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const image = () => imageRef.current;
  const orderable = canOrderNow(item, activePeriod);

  return (
    <article
      id={item.id}
      className="menu-card"
      data-sold-out={item.isSoldOut ? "true" : undefined}
      data-later={!item.isSoldOut && !orderable ? "true" : undefined}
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
        {item.isSoldOut && <span className="menu-card__ribbon label">Sold out</span>}
      </div>
      <div className="menu-card__body">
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
  index: number;
  onOpen: OpenDish;
  onQuickAdd: (item: MenuItem) => void;
  activePeriod: MealPeriod | null;
};

export function MenuSection({ category, index, onOpen, onQuickAdd, activePeriod }: MenuSectionProps) {
  const id = sectionId(category.id);
  const pictured = category.items.filter((item) => item.imageUrl);
  const listed = category.items.filter((item) => !item.imageUrl);

  return (
    <section id={id} className="menu-section" aria-labelledby={`${id}-title`}>
      <div className="menu-section__head">
        <span className="menu-section__index numerals" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
        <h2 id={`${id}-title`} className="menu-section__title" tabIndex={-1}>
          {category.name}
        </h2>
      </div>
      <div className="menu-section__body">
        {pictured.length > 0 && (
          <ul className="menu-grid" role="list">
            {pictured.map((item) => (
              <li key={item.id}>
                <MenuCard item={item} onOpen={onOpen} onQuickAdd={onQuickAdd} activePeriod={activePeriod} />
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
