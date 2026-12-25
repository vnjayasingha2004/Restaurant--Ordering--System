// Ownership: Member 1 (project owner) — UI/UX.
//
// The service board: what the kitchen is cooking now (the server's
// activePeriod, never the browser's clock), and three tabs to look at any
// meal's menu at any time. A meal that isn't on can be read but not ordered;
// all-day dishes can always be ordered.
//
// Tabs are links (?meal=lunch), so a choice survives a reload and can be
// shared. The tab moves the moment it's clicked; the menu follows when loaded.
import { useRef } from "react";
import { Link, useLocation, useNavigation } from "react-router-dom";

import { EASE, gsap, useGSAP } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import { MEAL_PERIODS, SERVICE_HOURS } from "../../services/menuService";
import type { MealPeriod, MenuResponse } from "../../types/menu";
import { requestedMeal } from "./menuLoader";

type MealBoardProps = Pick<MenuResponse, "activePeriod" | "nextPeriod" | "period">;

/** The pending choice while its menu loads, else the loaded one. */
function useShownPeriod(loaded: MealPeriod): MealPeriod {
  const navigation = useNavigation();
  const pending = navigation.location?.pathname === "/menu" ? requestedMeal(`${location.origin}${navigation.location.search}`) : undefined;
  return pending ?? loaded;
}

export function MealBoard({ activePeriod, nextPeriod, period }: MealBoardProps) {
  const { search } = useLocation();
  const shown = useShownPeriod(period);
  const tabsRef = useRef<HTMLUListElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const current = activePeriod ? SERVICE_HOURS[activePeriod] : null;
  const viewing = SERVICE_HOURS[period];

  const hrefFor = (meal: MealPeriod) => {
    const params = new URLSearchParams(search);
    params.set("meal", meal);
    return { search: `?${params}` };
  };

  // The underline slides to the chosen meal.
  useGSAP(
    () => {
      const tabs = tabsRef.current;
      const marker = markerRef.current;
      const tab = tabs?.querySelector<HTMLElement>(`[data-meal="${shown}"]`);
      if (!tabs || !marker || !tab) return;
      const place = (immediate: boolean) => {
        const props = { x: tab.offsetLeft, scaleX: tab.offsetWidth };
        if (immediate) gsap.set(marker, props);
        else gsap.to(marker, { ...props, duration: 0.5, ease: EASE.inOut, overwrite: true });
      };
      place(matchesMedia(MEDIA.reducedMotion) || gsap.getProperty(marker, "scaleX") === 1);
      const onResize = () => place(true);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    },
    { dependencies: [shown] },
  );

  return (
    <section className="board" data-surface="dark" aria-labelledby="board-status">
      <div className="board__status">
        <span className="board__dot" data-live={current ? "true" : "false"} aria-hidden="true" />
        <p id="board-status" className="board__title">
          {current ? (
            <>
              Now serving {current.name.toLowerCase()}
              <span className="board__until numerals">until {current.until}</span>
            </>
          ) : (
            <>
              Between services
              {nextPeriod && (
                <span className="board__until numerals">
                  {SERVICE_HOURS[nextPeriod].name} from {SERVICE_HOURS[nextPeriod].from}
                </span>
              )}
            </>
          )}
        </p>
      </div>

      <nav className="board__nav" aria-label="Choose a meal">
        <ul ref={tabsRef} className="board__tabs" role="list">
          {MEAL_PERIODS.map((meal) => (
            <li key={meal}>
              <Link
                to={hrefFor(meal)}
                replace
                preventScrollReset
                className="board__tab"
                data-meal={meal}
                aria-current={meal === shown ? "true" : undefined}
              >
                <span className="board__tab-name">{SERVICE_HOURS[meal].name}</span>
                <span className="board__tab-hours numerals">
                  {meal === activePeriod && <span>Now, </span>}
                  <span className="board__tab-range">
                    {SERVICE_HOURS[meal].from}–{SERVICE_HOURS[meal].until}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li className="board__marker-track" aria-hidden="true">
            <span ref={markerRef} className="board__marker" />
          </li>
        </ul>
      </nav>

      <p className="board__note" aria-live="polite">
        {period === activePeriod
          ? `Order from this menu until ${viewing.until}. Anything sold out is marked.`
          : `You're reading the ${viewing.name.toLowerCase()} menu. ${viewing.name} dishes can be ordered from ${viewing.from} to ${viewing.until}; pizza, short eats, sweets and drinks can be ordered any time.`}
      </p>
    </section>
  );
}
