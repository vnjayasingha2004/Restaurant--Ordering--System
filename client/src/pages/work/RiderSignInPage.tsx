// Ownership: Member 1 (project owner) — UI/UX.
//
// /rider/sign-in: a short sign-in for riders, made for one hand on a phone.
// It uses the same accounts as the rest of the site, but only lets riders in.
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { describeFailure } from "../../services/api";
import { signIn, signOut } from "../../services/authService";
import { SIGN_IN_PATH, useSession } from "../../services/session";

export function RiderSignInPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session.status === "signed-in" && session.user.role === "courier" && !busy) {
    return <Navigate to="/rider" replace />;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await signIn(identifier, password, true);
      if (user.role === "courier") {
        navigate("/rider", { replace: true });
        return;
      }
      await signOut();
      setError("That isn't a rider account. Ask a manager to make one for you.");
    } catch (failure) {
      const reason = describeFailure(failure);
      setError(reason.kind === "unreachable" ? "We couldn't reach the restaurant. Check your signal and try again." : reason.message);
    }
    setPassword("");
    setBusy(false);
  };

  return (
    <section className="rider-sign-in">
      <title>Rider sign in</title>
      <h1 className="rider__title">Rider sign in</h1>
      <p className="rider-sign-in__lead">Sign in at the start of your shift to see the orders waiting for you.</p>
      <form className="rider-sign-in__form" onSubmit={submit}>
        <label className="admin-field">
          <span className="label">Username or email</span>
          <input
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </label>
        <label className="admin-field">
          <span className="label">Password</span>
          <input
            required
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label className="rider-sign-in__show">
          <input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} />
          Show password
        </label>
        {error && (
          <p className="work-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button rider-card__main" disabled={busy}>
          {busy ? "Signing in…" : "Start my shift"}
        </button>
      </form>
      <p className="rider-sign-in__help">
        Forgot your password? <Link to={SIGN_IN_PATH}>Reset it here</Link>
      </p>
    </section>
  );
}
