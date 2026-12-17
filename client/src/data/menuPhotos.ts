// Ownership: Member 1 (project owner) — UI/UX.
//
// One photograph per menu dish, keyed by the dish id. PLACEHOLDERS: licensed
// stand-ins from Unsplash and Wikimedia Commons (sources listed in DESIGN.md), saved locally in
// src/assets/menu/ (800 x 600 WebP) and never hot-linked. Each was chosen to
// show the dish itself; replace a file with the restaurant's own shot of the
// same dish, keeping its name, and the photo changes everywhere.
//
// Dishes that would look the same on the plate share one photo (SHARED).
// Dishes without an entry here keep the photo set in the menu data.

const FILES = import.meta.glob<string>("../assets/menu/*.webp", { eager: true, import: "default" });

const byId: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -".webp".length), url]),
);

/** Dish id -> the id whose photo it uses. */
const SHARED: Record<string, string> = {};

/** The photo for a menu dish, if it has one of its own. */
export const menuPhoto = (id: string): string | undefined => byId[SHARED[id] ?? id];

/**
 * Bottles and glasses are shot upright (800 x 1000) so the whole drink fits.
 * Their cards and dialog keep that shape on phones too, instead of the usual 4:3.
 */
const TALL = new Set([
  "coca-cola",
  "coke-zero",
  "sprite",
  "cream-soda",
  "tonic-water",
  "lime-soda",
  "faluda",
  "passion-fruit",
  "wood-apple",
  "avocado-juice",
  "iced-coffee",
]);

export const hasTallPhoto = (id: string): boolean => TALL.has(id);
