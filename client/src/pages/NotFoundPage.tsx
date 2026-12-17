// Ownership: Member 1 (project owner) — UI/UX.
import { MagneticButton } from "../components/motion/MagneticButton";
import { PageShell } from "./PageShell";

export function NotFoundPage() {
  return (
    <PageShell title="Page not found" lead="This page doesn't exist, or it has moved.">
      <div>
        <MagneticButton to="/">Back to home</MagneticButton>
      </div>
    </PageShell>
  );
}
