// Ownership: Member 1 (project owner) — UI/UX.
//
// A diner's own table bookings: what's coming up, and the ones already past.
// A confirmed booking can be cancelled until its start time. Needs a signed-in
// customer (services/session.ts); dev builds show sample bookings with ?preview.
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { BRAND } from "../config/brand";
import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../config/restaurant";
import { cancelBooking, getMyBookings } from "../services/adminService";
import { describeFailure } from "../services/api";
import { signInHref, useSession } from "../services/session";
import type { BookingRow, ReservationStatus } from "../types/admin";
import { addDays, clockLabel, colomboDate, durationLabel, guestsLabel, longDateLabel } from "./reserve/booking";
import { isPreviewMode } from "./work/preview";
import { previewBookings } from "./work/teamPreview";
import "./MyBookings.css";

const STATUS_TEXT: Record<ReservationStatus, string> = {
  confirmed: "Booked",
  seated: "At the table",
  completed: "Visited",
  cancelled: "Cancelled",
  no_show: "Missed",
};

function sampleBookings(): BookingRow[] {
  const today = colomboDate(new Date());
  const [first, , second] = previewBookings(addDays(today, 4));
  const [past] = previewBookings(addDays(today, -12));
  return [
    { ...first, _id: "m1", status: "confirmed" },
    { ...second, _id: "m2", status: "confirmed", notes: undefined },
    { ...past, _id: "m3", status: "completed" },
  ];
}

function useMyBookings(mode: "live" | "preview" | "off") {
  const [bookings, setBookings] = useState<BookingRow[]>(() => (mode === "preview" ? sampleBookings() : []));
  const [loading, setLoading] = useState(mode === "live");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (mode !== "live") return Promise.resolve();
    return getMyBookings()
      .then((fresh) => {
        setBookings(fresh);
        setError(null);
      })
      .catch((failure) => setError(describeFailure(failure).message))
      .finally(() => setLoading(false));
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (booking: BookingRow) => {
    if (mode === "preview") {
      setBookings((current) => current.map((item) => (item._id === booking._id ? { ...item, status: "cancelled" } : item)));
      return;
    }
    try {
      await cancelBooking(booking._id);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  return { bookings, loading, error, cancel };
}

function BookingItem({ booking, onCancel }: { booking: BookingRow; onCancel?: () => Promise<void> }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const press = async () => {
    if (!onCancel) return;
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    await onCancel();
    setBusy(false);
    setArmed(false);
  };

  return (
    <li className="my-booking" data-status={booking.status}>
      <p className="my-booking__when">
        {longDateLabel(colomboDate(new Date(booking.startTime)))}
        <span className="numerals"> · {clockLabel(booking.startTime)}</span>
      </p>
      <p className="my-booking__what">
        {booking.tableId ? `Table ${booking.tableId.tableNumber}` : "Table to be confirmed"}, {guestsLabel(booking.guestCount)},{" "}
        {durationLabel(booking.durationMinutes)}
      </p>
      {booking.cellarPick && <p className="my-booking__bottle">Waiting at your table: {booking.cellarPick}</p>}
      {booking.notes && <p className="my-booking__notes">“{booking.notes}”</p>}
      <div className="my-booking__foot">
        <span className="label my-booking__status">{STATUS_TEXT[booking.status]}</span>
        {onCancel && (
          <button type="button" className="button button--ghost my-booking__cancel" disabled={busy} aria-busy={busy} onClick={press}>
            {busy ? "Cancelling…" : armed ? "Tap again to cancel" : "Cancel booking"}
          </button>
        )}
      </div>
    </li>
  );
}

function BookingList({ mode }: { mode: "live" | "preview" }) {
  const { bookings, loading, error, cancel } = useMyBookings(mode);
  const [now] = useState(() => Date.now());
  const upcoming = bookings
    .filter((booking) => ["confirmed", "seated"].includes(booking.status) && new Date(booking.endTime).getTime() > now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = bookings.filter((booking) => !upcoming.includes(booking));

  if (loading) return <p className="my-bookings__muted">Finding your bookings…</p>;

  return (
    <>
      {error && (
        <p className="my-bookings__error" role="alert">
          {error}
        </p>
      )}

      <section aria-labelledby="upcoming-title" className="my-bookings__group">
        <h2 id="upcoming-title" className="label my-bookings__heading">
          Coming up
        </h2>
        {upcoming.length === 0 ? (
          <p className="my-bookings__muted">
            Nothing booked yet. <Link to="/reserve" className="link-draw">Choose a table</Link>
          </p>
        ) : (
          <ul className="my-bookings__list" role="list">
            {upcoming.map((booking) => (
              <BookingItem
                key={booking._id}
                booking={booking}
                onCancel={
                  booking.status === "confirmed" && new Date(booking.startTime).getTime() > now ? () => cancel(booking) : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-title" className="my-bookings__group">
          <h2 id="past-title" className="label my-bookings__heading">
            Before
          </h2>
          <ul className="my-bookings__list" role="list">
            {past.map((booking) => (
              <BookingItem key={booking._id} booking={booking} />
            ))}
          </ul>
        </section>
      )}

      <p className="my-bookings__muted my-bookings__help">
        Running late or need to change the time? Call us on{" "}
        <a className="link-draw numerals" href={RESTAURANT_PHONE_LINK}>
          {RESTAURANT_PHONE}
        </a>
        . We hold a table for 30 minutes.
      </p>
    </>
  );
}

export function MyBookingsPage() {
  const session = useSession();
  const { search } = useLocation();
  const preview = isPreviewMode(search);

  return (
    <>
      <title>{`My bookings · ${BRAND.name}`}</title>
      <section className="my-bookings container">
        <h1 className="my-bookings__title">My bookings</h1>
        {preview ? (
          <>
            <p className="my-bookings__muted">Preview with sample bookings.</p>
            <BookingList mode="preview" />
          </>
        ) : session.status === "loading" ? (
          <p className="my-bookings__muted">One moment…</p>
        ) : session.status === "signed-in" ? (
          <BookingList mode="live" />
        ) : (
          <div className="my-bookings__signed-out">
            <p className="my-bookings__lead">Sign in to see the tables you've booked, or to cancel one.</p>
            <div className="my-bookings__actions">
              <Link className="button" to={signInHref("/bookings")}>
                Sign in
              </Link>
              <Link className="button button--ghost" to="/reserve">
                Book a table
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
