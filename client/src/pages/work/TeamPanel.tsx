// Ownership: Member 1 (project owner) — UI/UX.
//
// Manage > Team: make accounts for staff, riders and managers, and turn an
// account off when someone leaves. Turning it off signs them out at once.
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { PASSWORD_HINT, PASSWORD_PATTERN } from "../../lib/password";
import { describeFailure } from "../../services/api";
import { addTeamMember, getTeam, setTeamMemberActive } from "../../services/adminService";
import { useSession } from "../../services/session";
import type { TeamMember, TeamMemberInput, TeamRole } from "../../types/admin";
import { previewTeam } from "./teamPreview";

const ROLES: { role: TeamRole; label: string; plural: string }[] = [
  { role: "courier", label: "Rider", plural: "Riders" },
  { role: "staff", label: "Staff", plural: "Staff" },
  { role: "admin", label: "Manager", plural: "Managers" },
];

const EMPTY: TeamMemberInput = {
  firstName: "",
  lastName: "",
  phone: "",
  username: "",
  email: "",
  password: "",
  role: "courier",
};

export function TeamPanel({ mode }: { mode: "live" | "preview" }) {
  const session = useSession();
  const [team, setTeam] = useState<TeamMember[]>(() => (mode === "preview" ? previewTeam() : []));
  const [loading, setLoading] = useState(mode !== "preview");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const myId = session.status === "signed-in" ? session.user.id : null;

  const load = useCallback(() => {
    if (mode === "preview") return Promise.resolve();
    return getTeam()
      .then(setTeam)
      .catch((failure) => setError(describeFailure(failure).message))
      .finally(() => setLoading(false));
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (done: string, call: () => Promise<unknown>, preview: () => void) => {
    setBusy(true);
    setError(null);
    setSaved("");
    let ok = true;
    try {
      if (mode === "preview") preview();
      else {
        await call();
        await load();
      }
      setSaved(done);
    } catch (failure) {
      setError(describeFailure(failure).message);
      ok = false;
    }
    setBusy(false);
    return ok;
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await run(
      `${form.firstName} can now sign in as ${form.username.toLowerCase()}`,
      () => addTeamMember(form),
      () =>
        setTeam((current) => [
          ...current,
          { ...form, id: `u-${Date.now()}`, name: `${form.firstName} ${form.lastName}`, isActive: true },
        ]),
    );
    if (!ok) return;
    setForm(EMPTY);
    setAdding(false);
  };

  const toggle = (member: TeamMember) =>
    run(
      member.isActive ? `${member.name} can't sign in any more` : `${member.name} can sign in again`,
      () => setTeamMemberActive(member.id, !member.isActive),
      () => setTeam((current) => current.map((item) => (item.id === member.id ? { ...item, isActive: !item.isActive } : item))),
    );

  const field = (key: Exclude<keyof TeamMemberInput, "role">) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  if (loading) return <p className="work-empty">Loading the team…</p>;

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <p className="admin-panel__intro">
          Everyone who can open the team screens. Riders sign in at <strong>/rider/sign-in</strong>.
        </p>
        {!adding && (
          <button type="button" className="button" onClick={() => setAdding(true)}>
            Add someone
          </button>
        )}
      </div>

      {error && (
        <p className="work-error" role="alert">
          {error}
        </p>
      )}
      <p className="admin__saved" role="status">
        {saved}
      </p>

      {adding && (
        <section className="admin-card" aria-labelledby="add-member">
          <h2 id="add-member" className="admin-card__title">
            New team account
          </h2>
          <form className="admin-form" onSubmit={add}>
            <label className="admin-field">
              <span className="label">Job</span>
              <select
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as TeamRole }))}
              >
                {ROLES.map(({ role, label }) => (
                  <option key={role} value={role}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span className="label">First name</span>
              <input required maxLength={80} autoComplete="off" {...field("firstName")} />
            </label>
            <label className="admin-field">
              <span className="label">Last name</span>
              <input required maxLength={80} autoComplete="off" {...field("lastName")} />
            </label>
            <label className="admin-field">
              <span className="label">Phone</span>
              <input required type="tel" maxLength={25} autoComplete="off" {...field("phone")} />
            </label>
            <label className="admin-field">
              <span className="label">Email</span>
              <input required type="email" maxLength={254} autoComplete="off" {...field("email")} />
            </label>
            <label className="admin-field">
              <span className="label">Username</span>
              <input
                required
                pattern="[A-Za-z0-9_]{3,32}"
                title="3 to 32 letters, digits or underscores"
                autoCapitalize="none"
                autoComplete="off"
                {...field("username")}
              />
            </label>
            <label className="admin-field admin-field--wide">
              <span className="label">First password</span>
              <input required type="text" pattern={PASSWORD_PATTERN} title={PASSWORD_HINT} maxLength={128} autoComplete="off" {...field("password")} />
              <small>{PASSWORD_HINT}</small>
            </label>
            <div className="admin-form__actions">
              <button type="submit" className="button" disabled={busy}>
                {busy ? "Saving…" : "Make account"}
              </button>
              <button type="button" className="button button--ghost" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {ROLES.map(({ role, plural }) => {
        const members = team.filter((member) => member.role === role);
        return (
          <section key={role} aria-labelledby={`team-${role}`}>
            <h2 id={`team-${role}`} className="admin-group__title label">
              {plural}
            </h2>
            {members.length === 0 ? (
              <p className="kitchen-board__empty">Nobody yet.</p>
            ) : (
              <ul className="admin-list" role="list">
                {members.map((member) => (
                  <li key={member.id} className="admin-row" data-off={member.isActive ? undefined : "true"}>
                    <div className="admin-row__main">
                      <p className="admin-row__name">
                        {member.name}
                        {member.id === myId && " (you)"}
                        {!member.isActive && <span className="admin-tag">Off</span>}
                      </p>
                      <p className="admin-row__meta">
                        {member.username} · {member.phone || member.email}
                      </p>
                    </div>
                    {member.id !== myId && (
                      <div className="admin-row__actions">
                        <button type="button" className="button button--ghost" disabled={busy} onClick={() => toggle(member)}>
                          {member.isActive ? "Turn off" : "Turn on"}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
