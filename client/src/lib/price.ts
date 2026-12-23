// Ownership: Member 1 (project owner) — UI/UX.
//
// Price display for ordering surfaces: "Rs. 1,250" (LKR, en-LK, whole rupees).
// Totals in the browser are only for showing; the server prices the order at
// checkout from item and option ids, never from these numbers.
import type { MenuItem } from "../types/menu";

const number = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });

export function formatLkr(amount: number): string {
  return `Rs. ${number.format(amount)}`;
}

/** Item price plus the deltas of the chosen options. */
export function estimateUnitPrice(item: MenuItem, optionIds: readonly string[]): number {
  let total = item.price;
  for (const group of item.optionGroups) {
    for (const option of group.options) {
      if (optionIds.includes(option.id)) total += option.priceDelta;
    }
  }
  return total;
}
