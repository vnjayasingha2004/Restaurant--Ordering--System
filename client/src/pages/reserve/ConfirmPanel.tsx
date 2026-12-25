// Ownership: Member 1 (project owner) — UI/UX.
//
// The table you're sitting at: what you're booking, a note for the kitchen,
// and the confirm button. The POST needs a signed-in customer: a guest is sent
// to sign in and comes back to the same table with their note still there.
// Nothing is ever shown as booked unless the server booked it.
// A bottle reserved from the cellar page is listed with the booking facts.
// Once booked, the panel becomes the card that waits on the table: the table,
// the day, the time and the guests, large enough to read at a glance.
// Over the 3D room the panel can be folded down to its title line, so it
// stops covering the view; the rest stays one tap away.
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ChevronIcon, CloseIcon } from "../../components/ui/icons";
import type { ApiFailure } from "../../services/api";
import type { BookingRequest, Reservation } from "../../types/reservation";
import { matchesMedia, MEDIA } from "../../lib/media";
import { durationLabel, keepNote, longDateLabel, readNote, timeLabel } from "./booking";
import { placeOf, tableName, type PlanTable } from "./roomLayout";

export type ConfirmStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "failed"; failure: ApiFailure }
  | { kind: "booked"; reservation: Reservation };

const NOTES_MAX = 500;
const STACKED = "(max-width: 63.99rem)"; // the panel sits under the plan

type ConfirmPanelProps = {
  request: BookingRequest;
  table: PlanTable;
  status: ConfirmStatus;
  signInHref: string;
  /** A cellar bottle to have waiting at the table, if one was chosen. */
  bottle?: string;
  onRemoveBottle?: () => void;
  onConfirm: (notes: string) => void;
  onBack: () => void;
  onChange: () => void;
  onHome: () => void;
  /** Folded down to its title line (over the 3D room only). */
  collapsed?: boolean;
  /** Present when the panel can fold: shows the Hide / Show button. */
  onToggle?: () => void;
};

export function ConfirmPanel({
  request,
  table,
  status,
  signInHref,
  bottle,
  onRemoveBottle,
  onConfirm,
  onBack,
  onChange,
  onHome,
  collapsed = false,
  onToggle,
}: ConfirmPanelProps) {
  const id = useId();
  const [notes, setNotes] = useState(readNote);
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const booked = status.kind === "booked";
  const in3D = onToggle !== undefined;

  // Focus follows the panel: its heading when it opens and when the booking lands.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    if (in3D || !window.matchMedia(STACKED).matches) return;
    panelRef.current?.scrollIntoView({
      block: "start",
      behavior: matchesMedia(MEDIA.reducedMotion) ? "auto" : "smooth",
    });
  }, [table.tableNumber, booked, in3D]);

  useEffect(() => {
    keepNote(booked ? "" : notes);
  }, [notes, booked]);

  const failure = status.kind === "failed" ? status.failure : null;

  const toggle = onToggle && (
    <button
      type="button"
      className="confirm__toggle"
      aria-expanded={!collapsed}
      aria-controls={`${id}-body`}
      aria-label={collapsed ? "Show booking details" : "Hide booking details"}
      onClick={onToggle}
    >
      <span>{collapsed ? "Show" : "Hide"}</span>
      <ChevronIcon className="confirm__toggle-icon" width={18} height={18} />
    </button>
  );

  return (
    <aside
      ref={panelRef}
      className="confirm"
      aria-labelledby={`${id}-title`}
      data-booked={booked ? "true" : undefined}
      data-surface={booked ? "light" : undefined}
      data-collapsed={collapsed ? "true" : undefined}
    >
      {booked ? (
        <>
          <div className="confirm__head">
            <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="confirm__title">
              You're booked.
            </h2>
            {toggle}
          </div>
          <div id={`${id}-body`} className="confirm__body" inert={collapsed}>
            <div className="confirm__body-inner">
              <div className="ticket">
                <p className="ticket__table">{tableName(table.tableNumber)}</p>
                <p className="ticket__place">{placeOf(table)}</p>
                <dl className="ticket__facts">
                  <div className="ticket__date">
                    <dt className="label">Date</dt>
                    <dd>{longDateLabel(request.date)}</dd>
                  </div>
                  <div>
                    <dt className="label">Time</dt>
                    <dd>{timeLabel(request.time)}</dd>
                  </div>
                  <div>
                    <dt className="label">Guests</dt>
                    <dd>{request.guestCount}</dd>
                  </div>
                </dl>
                <p className="ticket__note">
                  The table is yours for {durationLabel(request.durationMinutes)}. We'll light the candle before you
                  arrive{bottle ? <>, and your {bottle} will be ready.</> : "."}
                </p>
                <p className="ticket__sign" aria-hidden="true">
                  See you by the lake
                </p>
              </div>
              <div className="confirm__actions">
                <button type="button" className="button" onClick={onHome}>
                  Back to home
                </button>
                <Link className="button button--ghost" to="/bookings">
                  My bookings
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="confirm__head">
            <div>
              <p className="confirm__place">{placeOf(table)}</p>
              <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="confirm__title">
                {tableName(table.tableNumber)}
                <span className="confirm__seats numerals">, {table.seats} seats</span>
              </h2>
            </div>
            {toggle}
          </div>

          <div id={`${id}-body`} className="confirm__body" inert={collapsed}>
            <div className="confirm__body-inner">
              <dl className="confirm__facts">
                <div>
                  <dt className="label">Date</dt>
                  <dd>{longDateLabel(request.date)}</dd>
                </div>
                <div>
                  <dt className="label">Time</dt>
                  <dd className="numerals">{timeLabel(request.time)}</dd>
                </div>
                <div>
                  <dt className="label">Guests</dt>
                  <dd className="numerals">{request.guestCount}</dd>
                </div>
                <div>
                  <dt className="label">For</dt>
                  <dd>{durationLabel(request.durationMinutes)}</dd>
                </div>
                {bottle && (
                  <div className="confirm__bottle">
                    <dt className="label">Waiting at the table</dt>
                    <dd>
                      <span className="bottle-chip">
                        <span className="bottle-chip__name">{bottle}</span>
                        {onRemoveBottle && (
                          <button
                            type="button"
                            className="bottle-chip__remove"
                            aria-label={`Remove ${bottle}`}
                            title="Remove"
                            onClick={onRemoveBottle}
                          >
                            <CloseIcon width={14} height={14} />
                          </button>
                        )}
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
              <button type="button" className="confirm__change link-draw" onClick={onChange}>
                Change date, time or guests
              </button>

              {failure?.kind === "auth" && failure.status === 403 ? (
                <div className="confirm__state" role="status">
                  <h3 className="confirm__state-title">Team accounts can't book here</h3>
                  <p>Use the Bookings screen to add a table for a guest, or sign in with a guest account.</p>
                  <div className="confirm__actions">
                    <Link className="button" to="/staff/bookings">
                      Open Bookings
                    </Link>
                  </div>
                </div>
              ) : failure?.kind === "auth" ? (
                <div className="confirm__state" role="status">
                  <h3 className="confirm__state-title">Sign in to confirm your reservation</h3>
                  <p>
                    Bookings are kept under your account, so you can see or cancel them later. Your table, time and note
                    will be waiting when you come back.
                  </p>
                  <div className="confirm__actions">
                    <Link className="button" to={signInHref}>
                      Sign in to confirm
                    </Link>
                    <button type="button" className="button button--ghost" onClick={onBack}>
                      Choose another table
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="confirm__field">
                    <label className="label" htmlFor={`${id}-notes`}>
                      A note for us <span className="confirm__optional">(optional)</span>
                    </label>
                    <textarea
                      id={`${id}-notes`}
                      className="confirm__notes"
                      rows={3}
                      maxLength={NOTES_MAX}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="A birthday, a high chair, no peanuts…"
                    />
                  </div>

                  {failure && (
                    <p className="confirm__error" role="alert">
                      {failure.kind === "unreachable"
                        ? "We lost the connection before we heard back. Press Confirm again: the same table is never booked twice for you."
                        : `That didn't go through: ${failure.message}. Nothing was booked.`}
                    </p>
                  )}

                  <div className="confirm__actions">
                    <button
                      type="button"
                      className="button"
                      onClick={() => onConfirm(notes.trim())}
                      disabled={status.kind === "sending"}
                      aria-busy={status.kind === "sending"}
                    >
                      {status.kind === "sending" ? "Confirming…" : "Confirm reservation"}
                    </button>
                    <button type="button" className="button button--ghost" onClick={onBack}>
                      Choose another table
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
