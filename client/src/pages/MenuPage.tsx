// Ownership: Member 1 (project owner) — UI/UX.
import { SpiceKey } from "./home/SpiceKey";
import { PageShell } from "./PageShell";

export function MenuPage() {
  return (
    <PageShell
      title="What we're cooking now"
      lead="Menu page shell. Only the meal being served right now, plus all-day dishes, will appear here."
      note="Filled in by Phase 3 (menu UI with mock data)."
    >
      {/* Phase 3: keep the key above the dish list. */}
      <SpiceKey />
    </PageShell>
  );
}
