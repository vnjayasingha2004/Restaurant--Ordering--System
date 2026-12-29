// Ownership: Member 1 (project owner) — UI/UX.
//
// Printed-menu header: small letter-spaced links either side of a centred
// wordmark. It reads the section underneath it (any element with
// data-surface="dark") and switches to light type over photographs and dark
// bands, so it never needs its own heavy background.
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { SIGN_IN_PATH, signInHref, useSession } from "../../services/session";

import { AccountMenu } from "./AccountMenu";
import { BRAND } from "../../config/brand";
import { useCart } from "../../providers/cart";
import { BasketIcon } from "../ui/icons";
import { NAV_LINKS } from "../../config/navigation";
import "./Header.css";

type Surface = "light" | "dark";
type Underneath = { surface: Surface; clear: boolean; fill: string };

const DEFAULT_UNDERNEATH: Underneath = { surface: "light", clear: false, fill: "" };

function opaqueBackground(element: HTMLElement): string {
  const color = getComputedStyle(element).backgroundColor;
  return color === "transparent" || color === "rgba(0, 0, 0, 0)" ? "" : color;
}

/** What is under the middle of the header: its surface, whether that section
 *  wants a clear header (data-header="clear"), and its background colour. */
function readUnderneath(header: HTMLElement | null): Underneath {
  const probeY = (header?.offsetHeight ?? 64) / 2;
  for (const element of document.elementsFromPoint(window.innerWidth / 2, probeY)) {
    if (header?.contains(element)) continue;
    const section = element.closest<HTMLElement>("[data-surface]");
    if (section) {
      return {
        surface: section.dataset.surface === "dark" ? "dark" : "light",
        clear: element.closest('[data-header="clear"]') !== null,
        fill: opaqueBackground(section),
      };
    }
    // The page covers what lies behind it: the footer waits there to be revealed.
    if (element.tagName === "MAIN" || element === document.body) break;
  }
  return DEFAULT_UNDERNEATH;
}

/** "Sign in" (back to this page afterwards), or the signed-in person's menu. */
function AccountLink({ className, rolling = false }: { className: string; rolling?: boolean }) {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (session.status === "signed-in") {
    return <AccountMenu user={session.user} className={rolling ? "" : "site-header__account--compact"} />;
  }
  const onSignIn = pathname === SIGN_IN_PATH;
  const label = "Sign in";
  return (
    <Link
      to={onSignIn ? `${pathname}${search}` : signInHref(`${pathname}${search}`)}
      className={className}
      data-text={rolling ? label : undefined}
      aria-current={onSignIn ? "page" : undefined}
    >
      {rolling ? <span className="link-roll__text">{label}</span> : label}
    </Link>
  );
}

/** The menu page has its own bar, and the checkout lists the order. */
const HAS_OWN_BASKET = ["/menu", "/checkout"];

function BasketButton({ className = "" }: { className?: string }) {
  const { count, setOpen } = useCart();
  const { pathname } = useLocation();
  if (count === 0 || HAS_OWN_BASKET.includes(pathname)) return null;
  return (
    <button
      type="button"
      className={`site-header__basket ${className}`}
      aria-haspopup="dialog"
      aria-label={`Your order, ${count} ${count === 1 ? "dish" : "dishes"}`}
      onClick={() => setOpen(true)}
    >
      <BasketIcon />
      <span className="site-header__basket-count" aria-hidden="true">
        {count}
      </span>
    </button>
  );
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [under, setUnder] = useState<Underneath>(DEFAULT_UNDERNEATH);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const navId = useId();

  // Close the mobile menu after navigating (state adjusted during render, no effect needed).
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  const update = useCallback(() => {
    const next = readUnderneath(headerRef.current);
    setUnder((prev) =>
      prev.surface === next.surface && prev.clear === next.clear && prev.fill === next.fill ? prev : next,
    );
    setScrolled(window.scrollY > 8);
  }, []);

  useLenis(update);
  // Re-read after each route change, once the new page has painted.
  useEffect(() => {
    const frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [pathname, update]);
  useEffect(() => {
    window.addEventListener("resize", update);
    // Lenis may be smoothing-off (touch, reduced motion): native scroll still fires.
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [update]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    // Tabbing past the last link closes the menu instead of moving on behind it.
    const onFocus = (event: FocusEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [menuOpen]);

  const [primary, secondary] = [NAV_LINKS.slice(0, 2), NAV_LINKS.slice(2)];
  const renderLinks = (links: typeof primary) =>
    links.map((link) => (
      <li key={link.to}>
        <NavLink to={link.to} className="link-roll" data-text={link.label}>
          <span className="link-roll__text">{link.label}</span>
        </NavLink>
      </li>
    ));

  return (
    <header
      ref={headerRef}
      className="site-header"
      data-surface={menuOpen ? "light" : under.surface}
      // Solid once scrolled, in the colour of the section underneath, unless
      // that section is composed for a clear header (hero, pinned chapters).
      data-solid={scrolled && !under.clear}
      style={{ "--header-fill": under.fill || undefined } as CSSProperties}
      data-menu-open={menuOpen}
    >
      <div className="site-header__inner">
        <Link to="/" className="site-header__logo tap" aria-label={`${BRAND.name}, home`}>
          <span className="site-header__logo-name">{BRAND.short}</span>
          <span className="site-header__logo-kind">Restaurant</span>
        </Link>

        <AccountLink className="site-header__account site-header__account--compact label" />
        <BasketButton className="site-header__basket--compact" />

        <button
          ref={toggleRef}
          type="button"
          className="site-header__toggle label"
          aria-expanded={menuOpen}
          aria-controls={navId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav
          id={navId}
          className="site-header__nav"
          aria-label="Main"
          // Close straight away on link click; the navigation itself commits later (in a transition).
          onClick={(event) => {
            if ((event.target as Element).closest("a")) setMenuOpen(false);
          }}
        >
          <ul className="site-header__links site-header__links--left">{renderLinks(primary)}</ul>
          <ul className="site-header__links site-header__links--right">
            {renderLinks(secondary)}
            <li className="site-header__phone-only">
              <NavLink to="/bookings">My bookings</NavLink>
            </li>
            <li className="site-header__account-item">
              <AccountLink className="site-header__account link-roll" rolling />
            </li>
            <li className="site-header__basket-item">
              <BasketButton />
            </li>
            <li>
              <Link to="/menu" className="button site-header__order">
                Order now
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
