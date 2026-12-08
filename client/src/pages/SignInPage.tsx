// Ownership: Member 1 (project owner) — UI/UX.
//
// HOLDING PAGE for /sign-in. Sign-in, registration and roles are Member 2's
// work: replace this page with the real form (see services/session.ts). It
// keeps ?next= so the diner can go straight back to where they were.
import { useSearchParams } from "react-router-dom";

import { MagneticButton } from "../components/motion/MagneticButton";
import { PageShell } from "./PageShell";

/** Only same-site paths, never a full URL from the query string. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/menu";
}

export function SignInPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  return (
    <PageShell
      title="Sign in"
      lead="Sign in to order for delivery or collection, follow your order as it cooks and travels, and keep your usual dishes one tap away."
      note="Accounts are opening soon. Until then you can read every menu and fill your basket; it stays on this device."
    >
      <div>
        <MagneticButton to={next} arrow>
          {next.startsWith("/menu") ? "Back to the menu" : "Back to where you were"}
        </MagneticButton>
      </div>
    </PageShell>
  );
}
