// Ownership: Member 1 (project owner) — UI/UX.
//
// Menu: only the meal being served now plus the all-day dishes, exactly as the
// server sends them (services/menuService.ts). The page asks again whenever
// the tab comes back into view, so a menu left open over a service change
// catches up.
import { Suspense, useEffect, useRef } from "react";
import { Await, useLoaderData, useRevalidator } from "react-router-dom";

import { SplitReveal } from "../components/motion/SplitReveal";
import { BRAND } from "../config/brand";
import { MenuBody } from "./menu/MenuBody";
import type { MenuLoaderData } from "./menu/menuLoader";
import { MenuError, MenuSkeleton } from "./menu/MenuStates";
import "./menu/Menu.css";
import "./menu/ItemDialog.css";
import "./menu/Cart.css";

function useRevalidateOnReturn() {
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
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}

export function MenuPage() {
  const { menu } = useLoaderData() as MenuLoaderData;
  useRevalidateOnReturn();

  return (
    <>
      <title>{`Menu · ${BRAND.name}`}</title>
      <div className="menu" data-surface="light">
        <header className="menu-head container">
          <SplitReveal as="h1" by="words" immediate delay={0.15} className="menu-head__title">
            What we're cooking now
          </SplitReveal>
          <p className="menu-head__lead">
            Breakfast, lunch and dinner each have their own menu. You'll see the one on the stove right now, with the
            short eats, sweets and drinks we serve all day.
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
