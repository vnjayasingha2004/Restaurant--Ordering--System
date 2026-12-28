// Ownership: Member 1 (project owner) — UI/UX.
//
// Menu: only the meal being served now plus the all-day dishes, exactly as the
// server sends them (services/menuService.ts). The page asks again whenever
// the tab comes back into view or the kitchen changes a dish, so a menu left
// open catches up.
import { Suspense, useEffect, useRef } from "react";
import { Await, useLoaderData, useRevalidator } from "react-router-dom";

import { SplitReveal } from "../components/motion/SplitReveal";
import { BRAND } from "../config/brand";
import { onMenuChanged } from "../services/liveUpdates";
import { MenuBody } from "./menu/MenuBody";
import type { MenuLoaderData } from "./menu/menuLoader";
import { MenuError, MenuSkeleton } from "./menu/MenuStates";
import "./menu/Menu.css";
import "./menu/ItemDialog.css";
import "./menu/Cart.css";

function useFreshMenu() {
  const revalidator = useRevalidator();
  const revalidate = useRef(revalidator.revalidate);

  useEffect(() => {
    revalidate.current = revalidator.revalidate;
  }, [revalidator.revalidate]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void revalidate.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    const stop = onMenuChanged(() => void revalidate.current());
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

export function MenuPage() {
  const { menu } = useLoaderData() as MenuLoaderData;
  useFreshMenu();

  return (
    <>
      <title>{`Menu · ${BRAND.name}`}</title>
      <div className="menu" data-surface="light">
        <header className="menu-head container">
          <SplitReveal as="h1" by="words" immediate delay={0.15} className="menu-head__title">
            What we're cooking now
          </SplitReveal>
          <p className="menu-head__lead">
            This is the menu for the meal we're serving now. Short eats, sweets, pizza and drinks are on it all day.
            Use the tabs to look at the other meals.
          </p>
        </header>
        <Suspense fallback={<MenuSkeleton />}>
          <Await resolve={menu} errorElement={<MenuError />}>
            {(resolved) => <MenuBody menu={resolved} />}
          </Await>
        </Suspense>
      </div>
    </>
  );
}
