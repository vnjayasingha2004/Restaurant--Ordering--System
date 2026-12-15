// Ownership: Member 1 (project owner) — UI/UX.
//
// Wording helpers for dish details.
import type { MenuOptionGroup } from "../../types/menu";

const ALLERGEN_NAMES: Record<string, string> = {
  peanuts: "peanuts",
  tree_nuts: "tree nuts",
  dairy: "dairy",
  eggs: "eggs",
  fish: "fish",
  shellfish: "shellfish",
  soy: "soy",
  wheat: "wheat (gluten)",
  sesame: "sesame",
};

/** "fish, eggs and wheat (gluten)" */
export function allergenList(allergens: readonly string[]): string {
  const names = allergens.map((allergen) => ALLERGEN_NAMES[allergen] ?? allergen.replaceAll("_", " "));
  return new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" }).format(names);
}

/** How many choices a group wants, in words: "Choose 1", "Optional, up to 2". */
export function optionRule({ minSelect, maxSelect }: MenuOptionGroup): string {
  if (minSelect === 0) return maxSelect === 1 ? "Optional" : `Optional, up to ${maxSelect}`;
  if (minSelect === maxSelect) return `Choose ${minSelect}`;
  return `Choose ${minSelect} to ${maxSelect}`;
}
