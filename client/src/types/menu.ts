// Ownership: Member 1 (project owner) — UI/UX.
//
// The customer menu API contract (Phase 3 brief). Components depend only on
// these types, so the mock service can be swapped for the real API without
// touching them.
//
// Mapping the server's MenuItem model (server/src/modules/menu/menu.model.ts)
// onto this contract, for whoever builds the endpoint:
//   spiceLevel      not_spicy → "none", very_hot → "extra_hot" (others match)
//   isVegetarian    dietaryTags includes "vegetarian" (or "vegan")
//   isVegan         dietaryTags includes "vegan"
//   isSoldOut       !isAvailable
//   preparationMinutes  preparationTimeMinutes
//   mealPeriod      mealPeriod (same values, including "all_day")
//   optionGroups    not in the model yet
//   activePeriod    getCurrentMealPeriod() in server/src/modules/menu/mealSchedule.ts
//
// GET /api/menu?period=breakfast|lunch|dinner lets a diner BROWSE any meal.
// Only dishes from the meal being served now (activePeriod) and all-day dishes
// can be ordered; the server enforces that again at checkout.

export type MealPeriod = "breakfast" | "lunch" | "dinner";

/** When a dish is cooked: one meal, or all day. */
export type ServicePeriod = MealPeriod | "all_day";

export type SpiceLevel = "none" | "mild" | "medium" | "hot" | "extra_hot";

export interface MenuOption {
  id: string;
  name: string;
  /** Whole LKR added to the item price; display/estimate only. */
  priceDelta: number;
  isAvailable: boolean;
}

export interface MenuOptionGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: MenuOption[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  /** Whole LKR, display only — never sent back to the server as a price. */
  price: number;
  imageUrl: string;
  spiceLevel: SpiceLevel;
  isVegetarian: boolean;
  isVegan: boolean;
  allergens: string[];
  preparationMinutes: number;
  isSoldOut: boolean;
  isFeatured: boolean;
  optionGroups: MenuOptionGroup[];
  mealPeriod: ServicePeriod;
  /** Set by staff on the server. */
  isHouseFavorite: boolean;
  /** One of the ten dishes sold most this week (Colombo time, Monday to Sunday). */
  isBestSellerThisWeek: boolean;
  bestSellerRank: number | null;
  /** This browser's guest id has ordered it at least twice (x-guest-id header). */
  isMostOrderedByYou: boolean;
  mostOrderedByYouRank: number | null;
}

export interface MenuCategory {
  id: string;
  name: string;
  items: MenuItem[];
}

export interface MenuResponse {
  timezone: "Asia/Colombo";
  /** Decided by the SERVER, never the browser. null = between services. */
  activePeriod: MealPeriod | null;
  /** Between services: the meal that starts next (server clock). Otherwise null. */
  nextPeriod: MealPeriod | null;
  /** The meal these categories list: the one asked for, else the one on now, else the next. */
  period: MealPeriod;
  /** That meal's dishes plus the all-day dishes. */
  categories: MenuCategory[];
}

/** Orderable right now: not sold out, and cooked now (server's activePeriod) or all day. */
export function canOrderNow(item: Pick<MenuItem, "isSoldOut" | "mealPeriod">, activePeriod: MealPeriod | null): boolean {
  return !item.isSoldOut && (item.mealPeriod === "all_day" || item.mealPeriod === activePeriod);
}
