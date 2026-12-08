// Ownership: Member 1 (project owner) — UI/UX.
//
// Shared shell for every page: header, animated <main>, footer and the global
// motion pieces (cursor, preloader).
import { useLenis } from "lenis/react";
import { useLayoutEffect, useRef, ViewTransition } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { ScrollTrigger } from "../../lib/gsap";
import { CustomCursor } from "../motion/CustomCursor";
import { Preloader } from "../motion/Preloader";
import { Footer } from "./Footer";
import { Header } from "./Header";
import "./RootLayout.css";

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

export function RootLayout() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useRouteChangeEffects(mainRef);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <ViewTransition key={pathname} enter="page-enter" exit="page-exit" default="none">
        <main id="main" ref={mainRef} tabIndex={-1} className="page">
          <Outlet />
        </main>
      </ViewTransition>
      <Footer />
      <CustomCursor />
      <Preloader />
    </>
  );
}
