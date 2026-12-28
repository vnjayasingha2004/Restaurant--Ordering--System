// Ownership: Member 1 (project owner) — UI/UX.
//
// Shared shell for every page: header, animated <main>, footer and the global
// motion pieces (cursor, opening scene, the curtain between pages). The basket
// opens from any page, so its drawer lives here too.
import { useLenis } from "lenis/react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { ScrollTrigger } from "../../lib/gsap";
import { preloadWalkIn } from "../../pages/reserve/walkInSupport";
import { useCart } from "../../providers/cart";
import { CustomCursor } from "../motion/CustomCursor";
import { Preloader } from "../motion/Preloader";
import { RouteCurtain } from "../motion/RouteCurtain";
import { Footer } from "./Footer";
import { Header } from "./Header";
import "./RootLayout.css";

const CartDrawer = lazy(() => import("../../pages/menu/Cart").then((cart) => ({ default: cart.CartDrawer })));

/** On every route change: jump to the top, refresh ScrollTrigger, move focus to the new page. */
function useRouteChangeEffects(main: React.RefObject<HTMLElement | null>) {
  const { pathname, hash } = useLocation();
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  const isFirstRender = useRef(true);

  useLayoutEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!hash) {
      if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
    }
    // Screen readers and keyboard users start reading the new page, not the old link.
    main.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, main]);
}

/** Pointing at (or tabbing to) any "Reserve" link fetches the 3D room ahead of the click. */
function usePreloadReserve() {
  useEffect(() => {
    const onIntent = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('a[href^="/reserve"]')) preloadWalkIn();
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("focusin", onIntent);
    return () => {
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("focusin", onIntent);
    };
  }, []);
}

export function RootLayout() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const { isOpen, announcement } = useCart();
  useRouteChangeEffects(mainRef);
  usePreloadReserve();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main key={pathname} id="main" ref={mainRef} tabIndex={-1} className="page">
        <Outlet />
      </main>
      <Footer />
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
      {isOpen && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
      <RouteCurtain />
      <CustomCursor />
      <Preloader />
    </>
  );
}
