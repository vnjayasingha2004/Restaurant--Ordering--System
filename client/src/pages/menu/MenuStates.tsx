// Ownership: Member 1 (project owner) — UI/UX.
//
// Loading and failure states for the menu. While the menu loads, the
// restaurant's name is written, again and again, where the dishes will be:
// the same moment as the curtain between pages, never a spinner.
import { useAsyncError, useRevalidator } from "react-router-dom";

import { Signature } from "../../components/motion/Signature";

export function MenuSkeleton() {
  return (
    <div className="menu-waiting container" role="status" aria-busy="true" aria-label="Loading the menu">
      <Signature decorative mode="loop" duration={1.8} className="menu-waiting__name" />
    </div>
  );
}

export function MenuError() {
  const error = useAsyncError();
  const revalidator = useRevalidator();
  if (import.meta.env.DEV) console.error("Menu failed to load", error);

  return (
    <div className="menu-error container" role="alert">
      <h2 className="menu-error__title">The menu didn't load.</h2>
      <p className="menu-error__text">Check your connection and try again. If it keeps happening, call us and we'll take your order.</p>
      <button
        type="button"
        className="button"
        onClick={() => revalidator.revalidate()}
        disabled={revalidator.state === "loading"}
      >
        {revalidator.state === "loading" ? "Trying again" : "Try again"}
      </button>
    </div>
  );
}
