// Ownership: Member 1 (project owner) — UI/UX.
//
// Shown instead of a page that crashed or whose files could not be loaded.
// The usual reason for missing files is a new version of the site going live
// while an old tab was open, and loading the page again fixes that.
import { useRouteError } from "react-router-dom";

import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../config/restaurant";
import { isMissingFile } from "../lib/missingFile";
import { PageShell } from "./PageShell";

export function ErrorPage() {
  const missing = isMissingFile(useRouteError());

  return (
    <PageShell
      title={missing ? "This page didn't load" : "Something went wrong"}
      lead={
        missing
          ? "Your connection may have dropped, or we've just updated the site. Load the page again to carry on."
          : "Sorry, that's our fault. Load the page again, and your basket will still be here."
      }
    >
      <div className="page-shell__actions">
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Load again
        </button>
        <a className="button button--ghost" href="/">
          Back to home
        </a>
      </div>
      <p>
        Still stuck? Call us on{" "}
        <a className="link-draw numerals" href={RESTAURANT_PHONE_LINK}>
          {RESTAURANT_PHONE}
        </a>
        .
      </p>
    </PageShell>
  );
}
