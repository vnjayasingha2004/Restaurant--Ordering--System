// Ownership: Member 1 (project owner) — UI/UX.
//
// A dark band above the listing with the dishes people order most. The server
// counts them: this week's best sellers for everyone, and the dishes this
// browser's guest id has ordered at least twice ("your usual"). With
// fewer than three (a quiet week) there is no band: one lonely dish looks as if
// nobody orders.
import { formatLkr } from "../../lib/price";
import type { MenuCategory, MenuItem } from "../../types/menu";
import type { OpenDish } from "./MenuSection";

const MIN_DISHES = 3;
const MAX_DISHES = 4;

type PopularStripProps = {
  categories: MenuCategory[];
  onOpen: OpenDish;
};

function pickDishes(categories: MenuCategory[]) {
  const all = categories.flatMap((category) => category.items).filter((item) => !item.isSoldOut);
  const yours = all
    .filter((item) => item.isMostOrderedByYou)
    .sort((a, b) => (a.mostOrderedByYouRank ?? 99) - (b.mostOrderedByYouRank ?? 99));
  const weekly = all
    .filter((item) => item.isBestSellerThisWeek && !item.isMostOrderedByYou)
    .sort((a, b) => (a.bestSellerRank ?? 99) - (b.bestSellerRank ?? 99));
  return { yours, dishes: [...yours, ...weekly].slice(0, MAX_DISHES) };
}

function DishLink({ item, position, isYours, onOpen }: { item: MenuItem; position: number; isYours: boolean; onOpen: OpenDish }) {
  return (
    <button type="button" className="popular__dish" onClick={() => onOpen(item, null)}>
      <span className="popular__photo">
        {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" decoding="async" />}
      </span>
      <span className="popular__text">
        <span className="popular__rank label numerals">{isYours ? "Your usual" : `No. ${position}`}</span>
        <span className="popular__name">{item.name}</span>
        <span className="popular__price numerals">{formatLkr(item.price)}</span>
      </span>
    </button>
  );
}

export function PopularStrip({ categories, onOpen }: PopularStripProps) {
  const { yours, dishes } = pickDishes(categories);
  if (dishes.length < MIN_DISHES) return null;

  return (
    <section className="popular" data-surface="dark" aria-labelledby="popular-title">
      <div className="popular__head">
        <h2 id="popular-title" className="popular__title">
          {yours.length > 0 ? "Your usual, and this week's favourites" : "Most ordered this week"}
        </h2>
        <p className="popular__note">Counted from finished orders since Monday.</p>
      </div>
      <ol className="popular__list" role="list">
        {dishes.map((item, index) => (
          <li key={item.id}>
            <DishLink
              item={item}
              position={index + 1 - yours.length}
              isYours={item.isMostOrderedByYou}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
