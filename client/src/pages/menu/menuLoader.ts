// Ownership: Member 1 (project owner) — UI/UX.
//
// Route loader for /menu. Returns the menu promise WITHOUT awaiting it, so the
// page renders immediately with its waiting state and <Await> fills it in.
import type { LoaderFunctionArgs } from "react-router-dom";

import { getMenu, MEAL_PERIODS } from "../../services/menuService";
import type { MealPeriod } from "../../types/menu";

/** The meal the diner picked (?meal=lunch); absent or unknown → the server decides. */
export function requestedMeal(url: string | URL): MealPeriod | undefined {
  const value = new URL(url).searchParams.get("meal");
  return MEAL_PERIODS.find((period) => period === value);
}

export function menuLoader({ request }: LoaderFunctionArgs) {
  return { menu: getMenu({ period: requestedMeal(request.url), signal: request.signal, pageUrl: request.url }) };
}

export type MenuLoaderData = ReturnType<typeof menuLoader>;

/** DOM id of a category's section (the sticky nav links to it). */
export const sectionId = (categoryId: string) => `menu-${categoryId}`;

/** Shared by a card's photo and the dialog's photo, so Flip can move one into the other. */
export const flipId = (item: { id: string }) => `dish-${item.id}`;
