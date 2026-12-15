// Ownership: Member 1 (project owner) — UI/UX.
//
// The one door to menu data. Today it returns the mock (services/mock), with a
// short delay so loading states are exercised. When the customer menu API
// exists, replace the body of getMenu() with the request below; components
// only see MenuResponse and do not change.
//
//   const { data } = await axios.get<MenuResponse>("/api/menu", { params: { period }, signal });
//   return data;
//
// `period` is the meal the diner wants to BROWSE; which meal is being served
// (activePeriod) is always the server's decision.
//
// Dev-only: append ?now=breakfast|lunch|dinner|none to the page URL to pretend
// the server clock is in another service. The real server has no such hook.
import type { MealPeriod, MenuResponse } from "../types/menu";
import { mockMenuResponse } from "./mock/menuMock";

const MOCK_LATENCY_MS = 350;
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

export async function getMenu({ period, signal, pageUrl }: GetMenuOptions = {}): Promise<MenuResponse> {
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(signal.reason);
    });
  });
  return mockMenuResponse(new Date(), { requested: period, forceNow: devClockOverride(pageUrl) });
}

/** Service hours for the "now serving" banner (display copy only). */
export const SERVICE_HOURS: Record<MealPeriod, { name: string; from: string; until: string }> = {
  breakfast: { name: "Breakfast", from: "8.00", until: "11.00" },
  lunch: { name: "Lunch", from: "11.30", until: "15.00" },
  dinner: { name: "Dinner", from: "17.00", until: "22.00" },
};
