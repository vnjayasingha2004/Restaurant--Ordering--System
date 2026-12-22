// Ownership: Member 2 (authentication and roles).
//
// /sign-in: the login page design (form on the left, the noodle bowl on the
// right) on top of the real accounts API. One page, six screens: sign in,
// create account, check your code, forgot password, new password, and the
// signed-in screen. ?next= sends people straight back to where they were.
import { isAxiosError } from "axios";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { BRAND } from "../config/brand";
import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../config/restaurant";
import { describeFailure } from "../services/api";
import { register, requestReset, resendCode, resetPassword, signIn, signOut, verifyEmail } from "../services/authService";
import { useSession, type SessionUser, type UserRole } from "../services/session";
import "./signin/SignIn.css";

type Screen = "login" | "register" | "verify" | "forgot" | "change" | "home";

const TITLES: Record<Screen, string> = {
  login: "Welcome back",
  register: "Create account",
  verify: "Check your code",
  forgot: "Reset password",
  change: "New password",
  home: "Signed in",
};

const PROFILES: Record<UserRole, { title: string; can: string[]; home: string; go: string }> = {
  customer: {
    title: "Your account",
    can: ["Order for delivery or collection.", "Book a table and see your bookings.", "Follow your order as it cooks and travels."],
    home: "/menu",
    go: "Go to the menu",
  },
  staff: {
    title: "Team account",
    can: ["Take orders through the kitchen.", "Check in tonight's bookings."],
    home: "/staff",
    go: "Open the kitchen screen",
  },
  courier: {
    title: "Rider account",
    can: ["See the deliveries given to you.", "Share your location while you ride."],
    home: "/rider",
    go: "Open your deliveries",
  },
  admin: {
    title: "Manager account",
    can: ["Everything the team can do.", "Run the menu and the tables.", "Create team accounts."],
    home: "/staff",
    go: "Open the kitchen screen",
  },
};

const TEST_ROLES: UserRole[] = ["customer", "staff", "courier", "admin"];

/** Only same-site paths, never a full URL from the query string. */
function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : null;
}

/** The server's first field error if there is one, otherwise its message. */
function explain(error: unknown): string {
  if (isAxiosError<{ message?: string; errors?: { message: string }[] }>(error)) {
    if (error.response?.status === 503 && error.response.data?.message) {
      return "Email delivery failed. Try again after one minute.";
    }
    const first = error.response?.data?.errors?.[0]?.message;
    if (first) return first;
  }
  const failure = describeFailure(error);
  if (failure.kind === "unreachable") return "We couldn't reach the server. Please try again in a moment.";
  return failure.message;
}

function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#${name}`} />
    </svg>
  );
}

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
};

function PasswordField({ id, label, value, onChange, autoComplete }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  const isNew = autoComplete === "new-password";
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="input pass">
        <Icon name="lock" />
        <input
          id={id}
          name={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          maxLength={128}
          minLength={isNew ? 15 : undefined}
          placeholder={!isNew ? "Enter your password" : label.startsWith("Confirm") ? "Repeat your password" : "At least 15 characters"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
        />
        <button
          type="button"
          className="eye"
          aria-controls={id}
          aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setShown((now) => !now)}
        >
          <Icon name={shown ? "eyeoff" : "eye"} />
        </button>
      </div>
    </div>
  );
}

// The API enforces the limit, even if the user reloads and the local timer disappears.
function ResendLink({ until, busy, onClick, label }: {
  until: number;
  busy: boolean;
  onClick: () => void;
  label: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until]);

  const seconds = Math.min(60, Math.ceil((until - now) / 1000));
  return (
    <button type="button" className="link" disabled={busy || seconds > 0} onClick={onClick}>
      {seconds > 0 ? "Resend in " + seconds + "s" : label}
    </button>
  );
}

function Message({ text }: { text: string }) {
  return (
    <p className="msg" role="alert">
      {text}
    </p>
  );
}

export function SignInPage({ standalone = false }: { standalone?: boolean } = {}) {
  const [params] = useSearchParams();
  const next = standalone ? null : safeNext(params.get("next"));
  const navigate = useNavigate();
  const session = useSession();

  const [screen, setScreen] = useState<Screen>("login");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(standalone ? "Sign in to manage your orders and reservations." : "Sign in to your " + BRAND.name + " account.");
  const [user, setUser] = useState<SessionUser | null>(null);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);

  const [person, setPerson] = useState({ firstName: "", lastName: "", phone: "", username: "", email: "" });
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [verifyUntil, setVerifyUntil] = useState(0);
  const [resetUntil, setResetUntil] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [testRole, setTestRole] = useState<UserRole>("customer");
  const firstRender = useRef(true);

  // Someone who is already signed in sees their account, not the form.
  const signedInUser = session.status === "signed-in" ? session.user : null;
  const shownUser = user ?? signedInUser;
  const activeScreen: Screen = shownUser && screen === "login" ? "home" : screen;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // The sign-in form remains usable while the larger 3D module loads.
    let closed = false;
    let stop: (() => void) | undefined;
    void import("./signin/bowl").then(({ startBowl }) => {
      if (!closed) stop = startBowl(root);
    }).catch(() => {
      if (closed) return;
      root.querySelectorAll<HTMLElement>(".scene-tools, .hint").forEach(el => { el.hidden = true; });
    });
    return () => { closed = true; stop?.(); };
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [activeScreen]);

  const go = (target: Screen) => {
    setError("");
    setStatus("");
    setCode("");
    setPassword("");
    setNewPassword("");
    setConfirm("");
    setScreen(target);
  };

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (failure) {
      setError(explain(failure));
    } finally {
      setBusy(false);
    }
  }

  const onSignIn = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      try {
        const signedIn = await signIn(identifier, password, remember);
        setPassword("");
        if (next) {
          navigate(next, { replace: true });
          return;
        }
        setUser(signedIn);
        setScreen("home");
      } catch (failure) {
        if (isAxiosError(failure) && failure.response?.status === 403 && identifier.includes("@")) {
          if (identifier.trim().toLowerCase() !== pendingEmail) setVerifyUntil(0);
          setPendingEmail(identifier.trim().toLowerCase());
        } else if (isAxiosError(failure) && failure.response?.status === 403 &&
            failure.response.data?.message?.startsWith("Verify your email")) {
          setError("Sign in with your email address to finish verification or request a new code.");
          return;
        }
        throw failure;
      }
    });
  };

  const onRegister = (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirm) {
      setError("The two passwords must match.");
      return;
    }
    void run(async () => {
      let deliveryFailed = false;
      try {
        const sent = await register({ ...person, password: newPassword });
        setPendingEmail(sent.email);
      } catch (failure) {
        // The account is already pending if SMTP fails. Allow a retry without registering twice.
        if (!isAxiosError(failure) || failure.response?.status !== 503 || !failure.response.data?.message) {
          throw failure;
        }
        setPendingEmail(person.email.trim().toLowerCase());
        deliveryFailed = true;
      }
      setVerifyUntil(Date.now() + 60_000);
      go("verify");
      if (deliveryFailed) setError("Email delivery failed. Wait one minute, then choose Resend code.");
    });
  };

  const onVerify = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await verifyEmail(pendingEmail, code);
      setIdentifier(pendingEmail);
      setPendingEmail("");
      setNotice("Email checked. Sign in with your email or username.");
      go("login");
    });
  };

  const onResend = () => {
    void run(async () => {
      setStatus("");
      try {
        await resendCode(pendingEmail);
      } catch (failure) {
        if (isAxiosError(failure) && failure.response?.status === 503) setVerifyUntil(Date.now() + 60_000);
        throw failure;
      }
      setVerifyUntil(Date.now() + 60_000);
      setCode("");
      setStatus("Check your inbox for the latest code. Allow one minute before requesting another.");
    });
  };

  const onForgot = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const sent = await requestReset(resetEmail);
      setResetEmail(sent.email);
      setResetUntil(Date.now() + 60_000);
      go("change");
    });
  };

  const onChange = (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirm) {
      setError("The two passwords must match.");
      return;
    }
    void run(async () => {
      await resetPassword(resetEmail, code, newPassword);
      setIdentifier(resetEmail);
      setResetEmail("");
      setNotice("Your password has been changed. Sign in with the new one.");
      go("login");
    });
  };

  const onSignOut = () => {
    void run(async () => {
      await signOut();
      setUser(null);
      setNotice("You signed out. Use your email or username to sign in again.");
      go("login");
    });
  };

  const fillTestAccount = () => {
    dialogRef.current?.close();
    setError("");
    setIdentifier(`test_${testRole}`);
    setPassword("");
    document.getElementById("loginPassword")?.focus();
  };

  const profile = shownUser ? PROFILES[shownUser.role] : null;
  const compact = activeScreen !== "login";

  const field = (key: keyof typeof person) => ({
    value: person[key],
    onChange: (event: { target: { value: string } }) => setPerson((now) => ({ ...now, [key]: event.target.value })),
  });

  let body: ReactNode;
  if (activeScreen === "login") {
    body = (
      <>
        <p className="intro">{notice}</p>
        <form onSubmit={onSignIn} noValidate={false}>
          <label htmlFor="identifier">Email or username</label>
          <div className="input">
            <Icon name="user" />
            <input
              id="identifier"
              placeholder="Enter your email or username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />
          </div>
          <PasswordField id="loginPassword" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
          <div className="row">
            <label className="remember">
              <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              Remember me
            </label>
            <button className="link" type="button" onClick={() => go("forgot")}>
              Forgot password?
            </button>
          </div>
          <Message text={error} />
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            {!busy && (
              <svg className="signin__arrow" viewBox="0 0 22 14" aria-hidden="true">
                <path d="M1 7h19m-6-6 6 6-6 6" />
              </svg>
            )}
          </button>
        </form>
        <p className="last">
          Don’t have an account?
          <button type="button" className="link" onClick={() => go("register")}>
            Create account
          </button>
        </p>
        {pendingEmail && (
          <p className="last">
            <button type="button" className="link" onClick={() => go("verify")}>
              Check the code for {pendingEmail}
            </button>
          </p>
        )}
      </>
    );
  } else if (activeScreen === "register") {
    body = (
      <>
        <p className="intro">We’ll email you a six-digit code to verify your account.</p>
        <form onSubmit={onRegister}>
          <div className="pair">
            <label>
              First name
              <input autoComplete="given-name" maxLength={80} required {...field("firstName")} />
            </label>
            <label>
              Last name
              <input autoComplete="family-name" maxLength={80} required {...field("lastName")} />
            </label>
          </div>
          <div className="pair">
            <label>
              Telephone
              <input type="tel" autoComplete="tel" maxLength={25} required {...field("phone")} />
            </label>
            <label>
              Username
              <input
                autoComplete="username"
                pattern="[A-Za-z0-9_]{3,32}"
                title="3–32 letters, digits or underscores"
                required
                {...field("username")}
              />
            </label>
          </div>
          <label>
            Email address
            <input type="email" autoComplete="email" maxLength={254} required {...field("email")} />
          </label>
          <PasswordField id="newPassword" label="Password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
          <PasswordField id="confirm" label="Confirm password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <Message text={error} />
          <button className="primary" disabled={busy}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <p className="last">
          Already registered?
          <button type="button" className="link" onClick={() => go("login")}>
            Sign in
          </button>
        </p>
      </>
    );
  } else if (activeScreen === "verify") {
    body = (
      <>
        <p className="intro">
          Enter the six-digit code for <strong>{pendingEmail}</strong>. It expires in 10 minutes.
        </p>
        <form onSubmit={onVerify}>
          <label>
            Verification code
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
          </label>
          <Message text={error} />
          <button className="primary" disabled={busy}>
            Verify email
          </button>
        </form>
        <p className="last">
          <ResendLink label="Resend code" until={verifyUntil} onClick={onResend} busy={busy} />{" "}
          ·{" "}
          <button type="button" className="link" onClick={() => go("login")}>
            Back to sign in
          </button>
        </p>
        <p className="status" role="status">
          {status}
        </p>
      </>
    );
  } else if (activeScreen === "forgot") {
    body = (
      <>
        <p className="intro">Enter the email on your account and we’ll send you a code to choose a new password.</p>
        <form onSubmit={onForgot}>
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              value={resetEmail}
              onChange={(event) => setResetEmail(event.target.value)}
              required
            />
          </label>
          <Message text={error} />
          <button className="primary" disabled={busy}>
            Send reset code
          </button>
        </form>
        <p className="last">
          <button type="button" className="link" onClick={() => go("login")}>
            Back to sign in
          </button>
        </p>
      </>
    );
  } else if (activeScreen === "change") {
    body = (
      <>
        <p className="intro">If {resetEmail} has a verified account, check your inbox. Codes expire in 10 minutes.</p>
        <form onSubmit={onChange}>
          <label>
            Reset code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
          </label>
          <PasswordField id="replacement" label="New password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
          <PasswordField id="repeat" label="Confirm password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <Message text={error} />
          <button className="primary" disabled={busy}>
            Update password
          </button>
        </form>
        <p className="last">
          <ResendLink label="Ask for a new code" until={resetUntil} onClick={() => go("forgot")} busy={busy} />{" "}
          ·{" "}
          <button type="button" className="link" onClick={() => go("login")}>
            Sign in
          </button>
        </p>
      </>
    );
  } else if (shownUser && profile) {
    body = (
      <>
        <p className="intro">Signed in as {shownUser.name}.</p>
        <div className="panel">
          <strong>{profile.title}</strong>
          {standalone ? (
            <p>{shownUser.email} · Email verified</p>
          ) : (
            <ul>
              {profile.can.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
        <Message text={error} />
        {!standalone && (
          <button type="button" className="primary" onClick={() => navigate(next ?? profile.home)}>
            {next ? "Back to where you were" : profile.go}
          </button>
        )}
        <button type="button" className="primary primary--quiet" onClick={onSignOut} disabled={busy}>
          Sign out
        </button>
      </>
    );
  }

  const heading = activeScreen === "home" && profile ? profile.title : TITLES[activeScreen];

  return (
    <div className="signin" data-surface="light" ref={rootRef}>
      <title>{`${activeScreen === "login" ? "Sign in" : heading} · ${BRAND.name}`}</title>
      <svg className="symbols" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <symbol id="user" viewBox="0 0 24 24">
          <circle cx="12" cy="7.7" r="3.9" />
          <path d="M4.5 20.5v-1.7a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1.7" />
        </symbol>
        <symbol id="lock" viewBox="0 0 24 24">
          <rect x="4.5" y="10" width="15" height="11" rx="2.6" />
          <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14.5v2.2" />
        </symbol>
        <symbol id="eye" viewBox="0 0 24 24">
          <path d="M2 12q10-15 20 0Q12 27 2 12Z" />
          <circle cx="12" cy="12" r="3.1" />
        </symbol>
        <symbol id="eyeoff" viewBox="0 0 24 24">
          <path d="m3 3 18 18M6.4 6.5Q4 8 2 12q6 9 14 6M10 4.8Q17 3 22 12l-2.7 3.4M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </symbol>
        <symbol id="reset-icon" viewBox="0 0 24 24">
          <path d="M4 10a8.3 8.3 0 1 1 1.6 7.1M4 4v6h6" />
        </symbol>
        <symbol id="pause-icon" viewBox="0 0 24 24">
          <path d="M8 5v14M16 5v14" strokeWidth="3" />
        </symbol>
        <symbol id="play-icon" viewBox="0 0 24 24">
          <path d="m7 5 12 7-12 7Z" fill="currentColor" />
        </symbol>
      </svg>

      <div className="account">
        {/* In the full website the shared navigation already includes this wordmark. */}
        {standalone && (
          <header className="signin__masthead">
            <div className="signin__wordmark">
              <span className="signin__name">{BRAND.short}</span>{" "}
              <span className="signin__kind">{BRAND.name.slice(BRAND.short.length).trim()}</span>
            </div>
          </header>
        )}
        <article>
          <section className={compact ? "signin__compact" : undefined}>
            <div className={activeScreen === "register" ? "signin__register" : undefined}>
              <h1 tabIndex={-1} ref={headingRef}>
                {heading}
                <span aria-hidden="true">.</span>
              </h1>
              {body}
            </div>
          </section>
        </article>
        <footer className="account-foot">
          {standalone ? (
            <span className="signin__location">
              <svg viewBox="0 0 40 24" width="36" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
                <path d="M10 12a10 10 0 0 1 20 0M2 12h36m-30 4h24m-18 4h12"/>
              </svg>
              {BRAND.tagline}
            </span>
          ) : import.meta.env.DEV && activeScreen === "login" ? (
            <button type="button" className="demo" onClick={() => dialogRef.current?.showModal()}>
              Try a test account
            </button>
          ) : (
            <a className="demo" href={RESTAURANT_PHONE_LINK}>
              Trouble signing in? Call {RESTAURANT_PHONE}
            </a>
          )}
          {!standalone && <span>We never share your details.</span>}
        </footer>
      </div>

      <section className="scene" data-surface="dark" id="stage" aria-label="Interactive noodle bowl">
        <div className="sun" />
        <svg className="art" viewBox="0 0 700 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <g id="cloud" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M0 65h197c23 0 23-30 2-30h-42c-5-42-69-48-82-6-17-13-41-6-48 9H0M0 56h195c9 0 9-12 0-12h-46c-1-36-57-46-67 0-12-17-39-18-49 3H0M47 50q14-14 29 0M94 44c3-30 43-29 44 0h-33c3-10 15-13 21-6M35 75h100m12 0h32M2 86h80" />
            </g>
            <g id="spark" fill="currentColor">
              <path d="M0-14Q1-1 10 0 1 1 0 14-1 1-10 0-1-1 0-14" />
            </g>
            <pattern id="waves" width="84" height="42" patternUnits="userSpaceOnUse">
              <g id="fan" fill="none" stroke="currentColor" strokeWidth="1.2">
                <path d="M0 42a42 42 0 0 1 84 0M7 42a35 35 0 0 1 70 0M14 42a28 28 0 0 1 56 0M21 42a21 21 0 0 1 42 0M28 42a14 14 0 0 1 28 0M35 42a7 7 0 0 1 14 0" />
              </g>
              <path d="M0 21a42 42 0 0 1 36.37 21H0M84 21A42 42 0 0 0 47.63 42H84" fill="var(--garden-night)" />
              <path
                d="M0 21a42 42 0 0 1 36.37 21M0 28a35 35 0 0 1 28 14M0 35a28 28 0 0 1 18.52 7M84 21A42 42 0 0 0 47.63 42M84 28a35 35 0 0 0-28 14M84 35a28 28 0 0 0-18.52 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </pattern>
            <linearGradient id="fade" x2="0" y2="1">
              <stop stopColor="white" stopOpacity="0" />
              <stop offset="1" stopColor="white" />
            </linearGradient>
            <mask id="waveFade">
              <rect width="700" y="590" height="260" fill="url(#fade)" />
            </mask>
          </defs>
          <g opacity=".64">
            <use href="#cloud" transform="translate(-32 180) scale(1.09)" />
            <use href="#cloud" transform="translate(746 390) scale(-1.07 1.07)" />
          </g>
          <g className="stars">
            <use href="#spark" x="170" y="124" />
            <use href="#spark" x="560" y="260" />
            <use href="#spark" transform="translate(578 237) scale(.55)" />
            <use href="#spark" x="106" y="500" />
            <use href="#spark" transform="translate(127 478) scale(.5)" />
            <use href="#spark" transform="translate(600 579) scale(.76)" />
          </g>
          <rect width="700" height="260" y="590" fill="url(#waves)" mask="url(#waveFade)" opacity=".16" />
        </svg>
        <div className="grain" />
        <canvas
          id="scene"
          tabIndex={0}
          aria-label="Drag the bowl to turn it or drag the chopsticks to lift the noodles. Arrow keys also work."
        />
        <div className="scene-tools">
          <button type="button" id="reset" title="Reset view" aria-label="Reset view">
            <Icon name="reset-icon" />
          </button>
          <button type="button" id="pause" title="Pause animation" aria-label="Pause animation">
            <Icon name="pause-icon" />
          </button>
        </div>
        <div className="hint">
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v6c0 5-3 8-7.4 8-3 0-5-1.3-7-4L2.6 13a1.8 1.8 0 0 1 2.7-2.3L8 13Z" />
          </svg>
          <span id="hint">Drag to rotate · Lift the chopsticks</span>
        </div>
      </section>

      {!standalone && import.meta.env.DEV && (
        <dialog ref={dialogRef}>
          <button type="button" className="dialog-close" aria-label="Close" onClick={() => dialogRef.current?.close()}>
            ×
          </button>
          <h2>Try a test account</h2>
          <p>
            Fills in the username of a test account. Its password is SEED_ACCOUNT_PASSWORD from the server’s .env (run
            the account seed first). This button only shows in development.
          </p>
          <label>
            Account type
            <select value={testRole} onChange={(event) => setTestRole(event.target.value as UserRole)}>
              {TEST_ROLES.map((role) => (
                <option key={role} value={role}>
                  {PROFILES[role].title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="primary" onClick={fillTestAccount}>
            Fill in the username
          </button>
        </dialog>
      )}
    </div>
  );
}
