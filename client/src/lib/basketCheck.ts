// Ownership: Member 1 (project owner) — UI/UX.
//
// Compares the basket with the menu being served now. A basket can wait in the
// browser for days, so prices may have moved and dishes may have sold out.
import type { CartLine } from "../providers/cart";
import { canOrderNow, type MenuResponse } from "../types/menu.ts";
import { estimateUnitPrice } from "./price.ts";

export interface BasketCheck {
  /** The basket at today's prices. */
  lines: CartLine[];
  /** Lines that can't be ordered now. */
  unavailable: ReadonlySet<string>;
  /** Lines whose price moved since they were added. */
  repriced: ReadonlySet<string>;
}

export function checkBasket(lines: CartLine[], menu: MenuResponse | null): BasketCheck {
  const unavailable = new Set<string>();
  const repriced = new Set<string>();
  if (!menu) return { lines, unavailable, repriced };

  const dishes = new Map(menu.categories.flatMap((category) => category.items.map((item) => [item.id, item])));

  const checked = lines.map((line) => {
    const dish = dishes.get(line.itemId);
    if (!dish) {
      unavailable.add(line.key);
      return line;
    }
    const options = dish.optionGroups.flatMap((group) => group.options);
    const hasOptions = line.optionIds.every((id) => options.some((option) => option.id === id && option.isAvailable));
    if (!hasOptions || !canOrderNow(dish, menu.activePeriod)) unavailable.add(line.key);
    const unitEstimate = estimateUnitPrice(dish, line.optionIds);
    if (!hasOptions || unitEstimate === line.unitEstimate) return line;
    repriced.add(line.key);
    return { ...line, unitEstimate };
  });

  return { lines: checked, unavailable, repriced };
}
