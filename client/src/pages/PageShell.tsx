// Ownership: Member 1 (project owner) — UI/UX.
//
// Temporary page body for the Phase 1 shells.
import type { ReactNode } from "react";

import { BRAND } from "../config/brand";
import { SplitReveal } from "../components/motion/SplitReveal";

type PageShellProps = {
  title: string;
  lead: string;
  /** Which later phase fills this page in. */
  note?: string;
  children?: ReactNode;
};

export function PageShell({ title, lead, note, children }: PageShellProps) {
  return (
    <>
      <title>{`${title} · ${BRAND.name}`}</title>
      <section className="page-shell container">
        <SplitReveal as="h1" by="words" immediate delay={0.15} className="page-shell__title">
          {title}
        </SplitReveal>
        <p className="page-shell__lead">{lead}</p>
        {note && <p className="page-shell__note">{note}</p>}
        {children}
      </section>
    </>
  );
}
