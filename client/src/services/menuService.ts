// Ownership: Member 1 (project owner) — UI/UX.
//
// The one door to menu data. It asks the API (GET /api/menu) and sends this
// browser's guest id, so the server can mark this week's best sellers and the
// dishes this guest orders most. If the API isn't running, the mock in
// services/mock answers instead, so the page still works on its own.
//
// `period` is the meal the diner wants to BROWSE; which meal is being served
// (activePeriod) is always the server's decision.
//
// Dev-only: append ?now=breakfast|lunch|dinner|none to the page URL to pretend
// the server clock is in another service. The real server has no such hook, so
// that always uses the mock.
import { api, describeFailure, type ApiEnvelope } from "./api";
import { menuPhoto } from "../data/menuPhotos";
import { getGuestId } from "./orderService";
import type { MealPeriod, MenuResponse } from "../types/menu";

export const MEAL_PERIODS: MealPeriod[] = ["breakfast", "lunch", "dinner"];
const CLOCK_OVERRIDES = [...MEAL_PERIODS, "none"] as const;

function devClockOverride(pageUrl: string | undefined): MealPeriod | "none" | undefined {
  if (!import.meta.env.DEV || !pageUrl) return undefined;
  const value = new URL(pageUrl).searchParams.get("now");
  return CLOCK_OVERRIDES.find((period) => period === value);
}

type GetMenuOptions = {
  /** The meal to list. Omitted: the server lists the meal on now (or the next one). */
  period?: MealPeriod;
  signal?: AbortSignal;
  /** The page URL, read only for the dev-only ?now= override. */
  pageUrl?: string;
};

async function fromApi(period: MealPeriod | undefined, signal?: AbortSignal): Promise<MenuResponse> {
  const { data } = await api.get<ApiEnvelope<MenuResponse>>("/menu", {
    params: period ? { period } : undefined,
    headers: { "x-guest-id": getGuestId() },
    signal,
  });
  const menu = data.data;
  // The database has no photos yet, so dishes keep the ones saved in src/assets.
  return {
    ...menu,
    categories: menu.categories.map((category) => ({
      ...category,
      items: category.items.map((item) => ({ ...item, imageUrl: item.imageUrl || menuPhoto(item.id) || "" })),
    })),
  };
}

export async function getMenu({ period, signal, pageUrl }: GetMenuOptions = {}): Promise<MenuResponse> {
  const forceNow = devClockOverride(pageUrl);
  if (!forceNow) {
    try {
      return await fromApi(period, signal);
    } catch (error) {
      if (signal?.aborted || describeFailure(error).kind !== "unreachable") throw error;
      // The built-in demo menu is for development only. On the live site a dead
      // kitchen server shows "can't reach the kitchen", not a menu nobody can order from.
      if (!import.meta.env.DEV) throw error;
    }
  }
  const { mockMenuResponse } = await import("./mock/menuMock");
  return mockMenuResponse(new Date(), { requested: period, forceNow });
}

/** Service hours for the "now serving" banner (display copy only). */
export const SERVICE_HOURS: Record<MealPeriod, { name: string; from: string; until: string }> = {
  breakfast: { name: "Breakfast", from: "8.00", until: "11.00" },
  lunch: { name: "Lunch", from: "11.30", until: "15.00" },
  dinner: { name: "Dinner", from: "17.00", until: "23.55" },
};
