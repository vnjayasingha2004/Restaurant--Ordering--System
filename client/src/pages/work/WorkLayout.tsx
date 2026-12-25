// Ownership: Member 1 (project owner) — UI/UX.
//
// The plain shell for the staff and rider screens: no opening scene or
// curtain, just the wordmark and the work.
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { BRAND } from "../../config/brand";
import { AccountMenu } from "../../components/layout/AccountMenu";
import { signInHref, useSession, type UserRole } from "../../services/session";
import { isPreviewMode } from "./preview";
import "./Work.css";

const TEAM_LINKS = [
  { to: "/staff", label: "Kitchen" },
  { to: "/staff/bookings", label: "Bookings" },
  { to: "/admin", label: "Manage" },
];

const RIDER_SIGN_IN = "/rider/sign-in";

export function WorkLayout() {
  const { pathname, search } = useLocation();
  const preview = isPreviewMode(search);
  const keep = preview ? "?preview" : "";
  const session = useSession();
  const user = session.status === "signed-in" ? session.user : null;
  const isRiderScreen = pathname.startsWith("/rider");
  const showTeamLinks = !isRiderScreen && (preview || user?.role === "staff" || user?.role === "admin");
  const links = TEAM_LINKS.filter((link) => link.to !== "/admin" || preview || user?.role === "admin");

  return (
    <div className="work">
      <a className="skip-link" href="#work-main">
        Skip to content
      </a>
      <header className="work-bar">
        <Link className="work-bar__brand tap" to="/">
          <span className="work-bar__name">{BRAND.short}</span>
          <span className="label work-bar__tag">Team</span>
        </Link>
        {showTeamLinks && (
          <nav className="work-bar__nav" aria-label="Team screens">
            {links.map((link) => (
              <NavLink key={link.to} className="work-bar__link" to={link.to + keep} end>
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}
        {user && (
          <AccountMenu user={user} className="work-bar__account" afterSignOut={isRiderScreen ? RIDER_SIGN_IN : "/sign-in"} />
        )}
      </header>
      <main id="work-main" className="work__main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

type WorkGateProps = {
  roles: UserRole[];
  title: string;
  children: (mode: "live" | "preview") => ReactNode;
};

export function WorkGate({ roles, title, children }: WorkGateProps) {
  const session = useSession();
  const { pathname, search } = useLocation();

  if (isPreviewMode(search)) return children("preview");

  if (session.status === "loading") {
    return <p className="work-empty">Checking who's signed in…</p>;
  }

  if (session.status === "signed-in" && roles.includes(session.user.role)) {
    return children("live");
  }

  return (
    <section className="work-gate">
      <h1 className="work-gate__title">{title}</h1>
      <p className="work-gate__text">
        {session.status === "signed-in"
          ? "Your account can't open this screen. Ask a manager to check your role."
          : "Sign in with your team account to open this screen."}
      </p>
      {session.status !== "signed-in" && (
        <Link className="button" to={pathname === "/rider" ? RIDER_SIGN_IN : signInHref(pathname)}>
          Sign in
        </Link>
      )}
    </section>
  );
}
