// Ownership: Member 1 (project owner) — UI/UX.
//
// The front-of-house list for one evening: who is coming, who is seated, and
// which tables still need a wipe. Seat guests from 15 minutes before their
// time to 30 minutes after; after that they can be marked as a no-show.
import { useCallback, useEffect, useRef, useState } from "react";

import { describeFailure } from "../../services/api";
import {
  cancelBooking,
  finishCleaning,
  getDayBookings,
  getTables,
  moveBooking,
  moveBookingToTable,
  type BookingStep,
} from "../../services/adminService";
import { emitWithReply, getLiveSocket } from "../../services/liveUpdates";
import type { AdminTable, BookingRow, ReservationStatus } from "../../types/admin";
import { addDays, clockLabel, colomboDate, guestsLabel, longDateLabel } from "../reserve/booking";
import { MoveTable, PhoneBooking } from "./PhoneBooking";
import { previewBookings, previewTables } from "./teamPreview";
import { WorkGate } from "./WorkLayout";

type Mode = "live" | "preview";

const EARLY = 15 * 60000;

const shortDuration = (minutes: number) => `${Math.floor(minutes / 60) || ""}${minutes % 60 === 30 ? "½" : ""}h`;
const LATE = 30 * 60000;

const STEP_RESULT: Record<BookingStep, ReservationStatus> = {
  "check-in": "seated",
  complete: "completed",
  "no-show": "no_show",
};

/** Who the table is for, and how to reach them. */
function guestOf(booking: BookingRow): { name: string; phone?: string } {
  if (booking.guestName) return { name: booking.guestName, phone: booking.guestPhone };
  if (booking.customerId && typeof booking.customerId === "object") {
    const { firstName, lastName, phone } = booking.customerId;
    return { name: `${firstName} ${lastName}`, phone };
  }
  return { name: "Guest" };
}

const FINISHED_LABEL: Partial<Record<ReservationStatus, string>> = {
  completed: "Finished",
  cancelled: "Cancelled",
  no_show: "No-show",
};

const TABLE_LABEL: Record<AdminTable["operationalStatus"], string> = {
  available: "Free",
  occupied: "Seated",
  cleaning: "Needs a wipe",
  maintenance: "Closed for repair",
};

function useDay(mode: Mode, date: string) {
  const [bookings, setBookings] = useState<BookingRow[]>(() => (mode === "preview" ? previewBookings(date) : []));
  const [tables, setTables] = useState<AdminTable[]>(() => (mode === "preview" ? previewTables() : []));
  const [loading, setLoading] = useState(mode !== "preview");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(mode === "preview");
  const [shownDate, setShownDate] = useState(date);

  if (shownDate !== date) {
    setShownDate(date);
    if (mode === "preview") setBookings(previewBookings(date));
    else setLoading(true);
  }

  // Only the newest request may fill the screen: a slow answer for another day is dropped.
  const latest = useRef(0);

  const load = useCallback(() => {
    if (mode === "preview") return Promise.resolve();
    const mine = ++latest.current;
    return Promise.all([getDayBookings(date), getTables()])
      .then(([freshBookings, freshTables]) => {
        if (mine !== latest.current) return;
        setBookings(freshBookings);
        setTables(freshTables.filter((table) => table.isActive));
        setError(null);
      })
      .catch((failure) => {
        if (mine !== latest.current) return;
        setBookings([]);
        setError(describeFailure(failure).message);
      })
      .finally(() => {
        if (mine === latest.current) setLoading(false);
      });
  }, [mode, date]);

  useEffect(() => {
    if (mode === "preview") return;

    const socket = getLiveSocket();
    const join = () => emitWithReply("staff:join").then((reply) => setLive(reply.success));
    const onChange = () => load();
    const onDisconnect = () => setLive(false);
    const events = ["reservation:created", "reservation:cancelled", "reservation:status-updated", "tables:changed"];

    load();
    join();
    socket.on("connect", join);
    socket.on("disconnect", onDisconnect);
    events.forEach((event) => socket.on(event, onChange));
    const poll = window.setInterval(load, 60000);

    return () => {
      window.clearInterval(poll);
      socket.off("connect", join);
      socket.off("disconnect", onDisconnect);
      events.forEach((event) => socket.off(event, onChange));
    };
  }, [mode, date, load]);

  const move = async (booking: BookingRow, step: BookingStep) => {
    if (mode === "preview") {
      const status = STEP_RESULT[step];
      setBookings((current) => current.map((item) => (item._id === booking._id ? { ...item, status } : item)));
      if (booking.tableId) {
        const tableState = status === "seated" ? "occupied" : status === "completed" ? "cleaning" : "available";
        setTables((current) =>
          current.map((table) => (table._id === booking.tableId?._id ? { ...table, operationalStatus: tableState } : table)),
        );
      }
      return;
    }
    try {
      await moveBooking(booking._id, step);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  const change = async (action: () => Promise<unknown>) => {
    if (mode === "preview") return;
    try {
      await action();
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  const cancel = (booking: BookingRow) => {
    if (mode === "preview") {
      setBookings((current) => current.map((item) => (item._id === booking._id ? { ...item, status: "cancelled" } : item)));
    }
    return change(() => cancelBooking(booking._id));
  };

  const moveTo = (booking: BookingRow, tableId: string) => change(() => moveBookingToTable(booking._id, tableId));

  const tableReady = async (table: AdminTable) => {
    if (mode === "preview") {
      setTables((current) => current.map((item) => (item._id === table._id ? { ...item, operationalStatus: "available" } : item)));
      return;
    }
    try {
      await finishCleaning(table._id);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  return { bookings, tables, loading, error, live, move, tableReady, cancel, moveTo, reload: load };
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function BookingCard({ booking, now, strict, onMove, onCancel, onMoveTo }: {
  booking: BookingRow;
  now: number;
  strict: boolean;
  onMove: (step: BookingStep) => Promise<void>;
  onCancel: () => Promise<void>;
  onMoveTo: (tableId: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState<"no-show" | "cancel" | null>(null);
  const [moving, setMoving] = useState(false);
  const guest = guestOf(booking);
  const start = new Date(booking.startTime).getTime();
  const canSeat = !strict || (now >= start - EARLY && now < new Date(booking.endTime).getTime());
  const late = now > start + LATE;
  const canNoShow = !strict || late;

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(null), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const press = async (step: BookingStep) => {
    if (step === "no-show" && armed !== "no-show") {
      setArmed("no-show");
      return;
    }
    setBusy(true);
    await onMove(step);
    setBusy(false);
    setArmed(null);
  };

  const cancel = async () => {
    if (armed !== "cancel") {
      setArmed("cancel");
      return;
    }
    setBusy(true);
    await onCancel();
    setBusy(false);
    setArmed(null);
  };

  return (
    <article className="order-card booking-card">
      {booking.status === "confirmed" && late && strict && <p className="booking-card__late label">Late</p>}
      <dl className="booking-card__facts">
        <div className="booking-card__table">
          <dt className="label">Table</dt>
          <dd className="numerals">{booking.tableId ? booking.tableId.tableNumber : "?"}</dd>
        </div>
        <div>
          <dt className="label">Time</dt>
          <dd className="numerals">{clockLabel(booking.startTime)}</dd>
        </div>
        <div>
          <dt className="label">Guests</dt>
          <dd className="numerals">{booking.guestCount}</dd>
        </div>
        <div>
          <dt className="label">Stay</dt>
          <dd className="numerals">{shortDuration(booking.durationMinutes)}</dd>
        </div>
      </dl>
      <p className="booking-card__guest">
        {guest.name}
        {guest.phone && (
          <>
            {", "}
            <a className="order-card__phone numerals tap" href={`tel:${guest.phone.replace(/[^\d+]/g, "")}`}>
              {guest.phone}
            </a>
          </>
        )}
      </p>
      <p className="booking-card__until">Until {clockLabel(booking.endTime)}</p>

      {booking.cellarPick && (
        <p className="booking-card__bottle">
          <span className="label">Have ready</span> {booking.cellarPick}
        </p>
      )}
      {booking.notes && <p className="order-card__notes">“{booking.notes}”</p>}

      <div className="order-card__actions">
        {booking.status === "confirmed" && (
          <>
            <button type="button" className="button" disabled={busy || !canSeat} onClick={() => press("check-in")}>
              Seat guests
            </button>
            {canNoShow && (
              <button type="button" className="button button--ghost order-card__quiet" disabled={busy} onClick={() => press("no-show")}>
                {armed === "no-show" ? "Tap again for no-show" : "No-show"}
              </button>
            )}
            {!late && (
              <button type="button" className="button button--ghost order-card__quiet" disabled={busy} onClick={() => setMoving(true)}>
                Move table
              </button>
            )}
            <button type="button" className="button button--ghost order-card__quiet" disabled={busy} onClick={cancel}>
              {armed === "cancel" ? "Tap again to cancel" : "Cancel"}
            </button>
            {strict && !canSeat && !late && <p className="order-card__note">Can be seated from 15 minutes before.</p>}
            {strict && late && canSeat && <p className="order-card__note">Came after all? You can still seat them.</p>}
          </>
        )}
        {booking.status === "seated" && (
          <button type="button" className="button" disabled={busy} onClick={() => press("complete")}>
            Finished
          </button>
        )}
      </div>
      {moving && <MoveTable booking={booking} onMove={onMoveTo} onClose={() => setMoving(false)} />}
    </article>
  );
}

function Day({ mode }: { mode: Mode }) {
  const now = useNow();
  const today = colomboDate(new Date(now));
  // No day picked means today, also after midnight on a screen that stays open.
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const setDate = (day: string) => setPicked(day === today ? null : day);
  const [adding, setAdding] = useState(false);
  const { bookings, tables, loading, error, live, move, tableReady, cancel, moveTo, reload } = useDay(mode, date);
  const strict = mode === "live";

  const coming = bookings.filter((booking) => booking.status === "confirmed");
  const seated = bookings.filter((booking) => booking.status === "seated");
  const finished = bookings.filter((booking) => FINISHED_LABEL[booking.status]);
  const guestsTonight = [...coming, ...seated].reduce((sum, booking) => sum + booking.guestCount, 0);

  const columns = [
    { id: "new", title: "Still to come", items: coming, empty: "No one else is booked for this day." },
    { id: "kitchen", title: "At the table", items: seated, empty: "No one seated yet." },
  ];

  return (
    <div className="kitchen-board">
      <title>Bookings</title>
      <div className="kitchen-board__top">
        <div>
          <h1 className="kitchen-board__title">Bookings</h1>
          <p className="kitchen-board__live label" data-live={live ? "true" : undefined}>
            <span className="kitchen-board__live-dot" aria-hidden="true" />
            {mode === "preview" ? "Preview with sample bookings" : live ? "Live" : "Reconnecting…"}
          </p>
        </div>
        <div className="booking-day" role="group" aria-label="Day">
          <button type="button" className="kitchen-board__filter" onClick={() => setDate(addDays(date, -1))}>
            ← Day before
          </button>
          <label className="booking-day__pick">
            <span className="visually-hidden">Pick a day</span>
            <input type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
          </label>
          <button type="button" className="kitchen-board__filter" onClick={() => setDate(addDays(date, 1))}>
            Day after →
          </button>
          {date !== today && (
            <button type="button" className="kitchen-board__filter" onClick={() => setDate(today)}>
              Today
            </button>
          )}
        </div>
      </div>

      <p className="booking-day__summary">
        {longDateLabel(date)} · {coming.length + seated.length === 0 ? "nothing booked" : `${guestsLabel(guestsTonight)} expected`}
        {mode === "live" && !adding && (
          <button type="button" className="button booking-day__add" onClick={() => setAdding(true)}>
            Add a phone booking
          </button>
        )}
      </p>

      {adding && (
        <PhoneBooking
          key={date}
          date={date}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            void reload();
          }}
        />
      )}

      {error && (
        <p className="work-error" role="alert">
          {error}
        </p>
      )}

      {tables.length > 0 && (
        <section className="table-strip" aria-labelledby="table-strip-title">
          <h2 id="table-strip-title" className="label table-strip__title">
            Tables right now
          </h2>
          <ul className="table-strip__list" role="list">
            {tables.map((table) => (
              <li key={table._id} className="table-strip__table" data-state={table.operationalStatus}>
                <span className="numerals table-strip__number">{table.tableNumber}</span>
                <span className="table-strip__state">{TABLE_LABEL[table.operationalStatus]}</span>
                {table.operationalStatus === "cleaning" && (
                  <button type="button" className="button table-strip__ready" onClick={() => tableReady(table)}>
                    Table ready
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading ? (
        <p className="work-empty">Loading bookings…</p>
      ) : (
        <div className="kitchen-board__columns booking-columns">
          {columns.map((column) => (
            <section key={column.id} className="kitchen-board__column" data-column={column.id} aria-labelledby={`bk-${column.id}`}>
              <h2 id={`bk-${column.id}`} className="kitchen-board__column-title label">
                {column.title} <span className="kitchen-board__count numerals">{column.items.length}</span>
              </h2>
              {column.items.length === 0 ? (
                <p className="kitchen-board__empty">{column.empty}</p>
              ) : (
                column.items.map((booking) => (
                  <BookingCard
                    key={booking._id}
                    booking={booking}
                    now={now}
                    strict={strict}
                    onMove={(step) => move(booking, step)}
                    onCancel={() => cancel(booking)}
                    onMoveTo={(tableId) => moveTo(booking, tableId)}
                  />
                ))
              )}
            </section>
          ))}
        </div>
      )}

      {finished.length > 0 && (
        <details className="kitchen-board__done">
          <summary className="label">Done for the day ({finished.length})</summary>
          <ul role="list">
            {finished.map((booking) => (
              <li key={booking._id}>
                <span className="numerals">{clockLabel(booking.startTime)}</span>
                <span>
                  {guestOf(booking).name}, {booking.tableId ? `table ${booking.tableId.tableNumber}` : "no table"}, {guestsLabel(booking.guestCount)}
                </span>
                <span>{FINISHED_LABEL[booking.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function BookingsPage() {
  return (
    <WorkGate roles={["staff", "admin"]} title="Bookings">
      {(mode) => <Day mode={mode} />}
    </WorkGate>
  );
}
