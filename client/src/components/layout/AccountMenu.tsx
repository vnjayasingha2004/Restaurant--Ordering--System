// Ownership: Member 1 (project owner) — UI/UX.
//
// The signed-in person in the header: their initials and first name, and a
// small menu with their pages and "Sign out". The team bar uses it too.
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { signOut } from "../../services/authService";
import type { SessionUser, UserRole } from "../../services/session";
import "./AccountMenu.css";

type MenuLink = { to: string; label: string };

const LINKS: Record<UserRole, MenuLink[]> = {
  customer: [
    { to: "/bookings", label: "My bookings" },
    { to: "/track", label: "Track an order" },
  ],
  staff: [
    { to: "/staff", label: "Kitchen orders" },
    { to: "/staff/bookings", label: "Bookings" },
  ],
  admin: [
    { to: "/staff", label: "Kitchen orders" },
    { to: "/staff/bookings", label: "Bookings" },
    { to: "/admin", label: "Manage" },
  ],
  courier: [{ to: "/rider", label: "Deliveries" }],
};

const ROLE_LABEL: Record<UserRole, string> = {
  customer: "Guest account",
  staff: "Staff",
  admin: "Manager",
  courier: "Rider",
};

type AccountMenuProps = {
  user: SessionUser;
  className?: string;
  /** Where to go after signing out. */
  afterSignOut?: string;
};

export function AccountMenu({ user, className = "", afterSignOut = "/" }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const menuId = useId();

  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const leave = async () => {
    setFailed(false);
    try {
      await signOut();
      navigate(afterSignOut);
    } catch {
      setFailed(true);
    }
  };

  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();

  return (
    <div ref={rootRef} className={`account-menu ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        className="account-menu__button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Your account, signed in as ${user.name}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="account-menu__initials" aria-hidden="true">
          {initials}
        </span>
        <span className="account-menu__first">{user.firstName}</span>
      </button>
      <div id={menuId} className="account-menu__panel" hidden={!open}>
        <p className="account-menu__name">{user.name}</p>
        <p className="account-menu__detail">
          {ROLE_LABEL[user.role]}, {user.email}
        </p>
        <ul role="list">
          {LINKS[user.role].map((link) => (
            <li key={link.to}>
              <Link to={link.to} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" className="account-menu__leave" onClick={leave}>
          Sign out
        </button>
        {failed && (
          <p className="account-menu__detail" role="alert">
            That didn't work. Check your connection and try again.
          </p>
        )}
      </div>
    </div>
  );
}
