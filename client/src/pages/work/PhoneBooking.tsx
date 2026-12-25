// Ownership: Member 1 (project owner) — UI/UX.
//
// Two small tools for the Bookings screen: write down a booking taken over the
// phone, and pick another free table for one that has to move.
import { useEffect, useState, type FormEvent } from "react";

import { addPhoneBooking } from "../../services/adminService";
import { describeFailure } from "../../services/api";
import { getAvailability } from "../../services/reservationService";
import type { BookingRow } from "../../types/admin";
import { type AvailableTable, type BookingRequest, type DurationMinutes } from "../../types/reservation";
import {
  clockLabel,
  colomboDate,
  durationLabel,
  durationsFor,
  fitDuration,
  guestsLabel,
  MAX_GUESTS,
  slotsFor,
  startTimeOf,
  timeLabel,
} from "../reserve/booking";
import { tableName } from "../reserve/roomLayout";

type Found = { question: string; tables: AvailableTable[]; error: string | null };

/** The tables free for a request; null while the server is thinking. */
function useFreeTables(request: BookingRequest | null) {
  const question = request ? JSON.stringify(request) : "";
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (!question) return;
    const controller = new AbortController();
    getAvailability(JSON.parse(question) as BookingRequest, controller.signal)
      .then(({ tables }) => setFound({ question, tables, error: null }))
      .catch((failure) => {
        if (!controller.signal.aborted) setFound({ question, tables: [], error: describeFailure(failure).message });
      });
    return () => controller.abort();
  }, [question]);

  return found?.question === question ? found : null;
}

function TableSelect({ request, value, onChange }: {
  request: BookingRequest | null;
  value: string;
  onChange: (tableId: string) => void;
}) {
  const found = useFreeTables(request);
  const chosen = found?.tables.some((table) => table._id === value) ? value : "";

  return (
    <label className="admin-field">
      <span className="label">Table</span>
      <select required value={chosen} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>
          {!found ? "Looking…" : found.error ? "Can't check tables" : found.tables.length === 0 ? "None free then" : "Choose"}
        </option>
        {found?.tables.map((table) => (
          <option key={table._id} value={table._id}>
            {tableName(table.tableNumber)}, {table.capacity} seats
          </option>
        ))}
      </select>
    </label>
  );
}

export function PhoneBooking({ date, onDone, onClose }: { date: string; onDone: () => void; onClose: () => void }) {
  const slots = slotsFor(date);
  const [time, setTime] = useState("19:00");
  const [guestCount, setGuestCount] = useState(2);
  const [wantedMinutes, setDuration] = useState<DurationMinutes>(90);
  const [tableId, setTableId] = useState("");
  const [guest, setGuest] = useState({ guestName: "", guestPhone: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (slots.length === 0) {
    return (
      <div className="phone-booking">
        <p>There are no more seatings on this day. Choose a later day first.</p>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Close
        </button>
      </div>
    );
  }

  const slot = slots.some((option) => option.time === time) ? time : slots[0].time;
  const durationMinutes = fitDuration(slot, wantedMinutes);
  const request: BookingRequest = { date, time: slot, guestCount, durationMinutes };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await addPhoneBooking({
        tableId,
        startTime: startTimeOf(request),
        guestCount,
        durationMinutes,
        guestName: guest.guestName,
        guestPhone: guest.guestPhone,
        ...(guest.notes.trim() ? { notes: guest.notes.trim() } : {}),
      });
      onDone();
    } catch (failure) {
      setError(describeFailure(failure).message);
      setBusy(false);
    }
  };

  return (
    <form className="phone-booking admin-form" onSubmit={save} aria-label="Add a phone booking">
      <label className="admin-field">
        <span className="label">Time</span>
        <select value={slot} onChange={(event) => setTime(event.target.value)}>
          {slots.map((option) => (
            <option key={option.time} value={option.time}>
              {timeLabel(option.time)}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span className="label">Guests</span>
        <select value={guestCount} onChange={(event) => setGuestCount(Number(event.target.value))}>
          {Array.from({ length: MAX_GUESTS }, (_, index) => index + 1).map((count) => (
            <option key={count} value={count}>
              {guestsLabel(count)}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span className="label">Stay</span>
        <select value={durationMinutes} onChange={(event) => setDuration(Number(event.target.value) as DurationMinutes)}>
          {durationsFor(slot).map((minutes) => (
            <option key={minutes} value={minutes}>
              {durationLabel(minutes)}
            </option>
          ))}
        </select>
      </label>
      <TableSelect request={request} value={tableId} onChange={setTableId} />
      <label className="admin-field">
        <span className="label">Name</span>
        <input
          required
          minLength={2}
          maxLength={100}
          value={guest.guestName}
          onChange={(event) => setGuest({ ...guest, guestName: event.target.value })}
        />
      </label>
      <label className="admin-field">
        <span className="label">Phone</span>
        <input
          required
          type="tel"
          maxLength={20}
          placeholder="077 123 4567"
          value={guest.guestPhone}
          onChange={(event) => setGuest({ ...guest, guestPhone: event.target.value })}
        />
      </label>
      <label className="admin-field admin-field--wide">
        <span className="label">Note (optional)</span>
        <input maxLength={500} value={guest.notes} onChange={(event) => setGuest({ ...guest, notes: event.target.value })} />
      </label>
      {error && (
        <p className="work-error admin-field--wide" role="alert">
          {error}
        </p>
      )}
      <div className="admin-form__actions">
        <button type="submit" className="button" disabled={busy}>
          {busy ? "Saving…" : "Save booking"}
        </button>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}

export function MoveTable({ booking, onMove, onClose }: {
  booking: BookingRow;
  onMove: (tableId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [tableId, setTableId] = useState("");
  const [busy, setBusy] = useState(false);
  const time = clockLabel(booking.startTime).replace(".", ":");
  const request: BookingRequest = {
    date: colomboDate(new Date(booking.startTime)),
    time,
    guestCount: booking.guestCount,
    durationMinutes: fitDuration(time, booking.durationMinutes),
  };

  return (
    <div className="booking-card__move">
      <TableSelect request={request} value={tableId} onChange={setTableId} />
      <div className="order-card__actions">
        <button
          type="button"
          className="button"
          disabled={!tableId || busy}
          onClick={async () => {
            setBusy(true);
            await onMove(tableId);
            setBusy(false);
            onClose();
          }}
        >
          Move
        </button>
        <button type="button" className="button button--ghost order-card__quiet" onClick={onClose}>
          Keep
        </button>
      </div>
    </div>
  );
}
