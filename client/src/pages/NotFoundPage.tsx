// Ownership: Member 1 (project owner) — UI/UX.
import { MagneticButton } from "../components/motion/MagneticButton";
import { PageShell } from "./PageShell";

export function NotFoundPage() {
  return (
    <PageShell title="This plate is empty" lead="We couldn't find that page.">
      <div>
        <MagneticButton to="/">Back to home</MagneticButton>
      </div>
    </PageShell>
  );
}
