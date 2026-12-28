// Ownership: Member 1 (project owner) — UI/UX.
//
// The four questions asked before walking in: date, time, guests, how long.
// The API needs all four to know which tables are free. Times are Colombo
// time and only offer real seatings (half-hourly, last one an hour before
// each service ends).
import { useId, useMemo, useState } from "react";

import { RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../../config/restaurant";
import { type BookingRequest, type DurationMinutes } from "../../types/reservation";
import { dateRange, durationLabel, durationsFor, fitDuration, MAX_GUESTS, slotsFor, timeLabel, type Slot } from "./booking";

type BookingFormProps = {
  initial: BookingRequest;
  submitLabel: string;
  onSubmit: (request: BookingRequest) => void;
  onCancel?: () => void;
};

function groupByService(slots: Slot[]) {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) groups.set(slot.service, [...(groups.get(slot.service) ?? []), slot]);
  return [...groups];
}

export function BookingForm({ initial, submitLabel, onSubmit, onCancel }: BookingFormProps) {
  const id = useId();
  const [request, setRequest] = useState(initial);
  const { min, max } = useMemo(() => dateRange(), []);
  const slots = useMemo(() => slotsFor(request.date), [request.date]);
  const timeIsValid = slots.some((slot) => slot.time === request.time);
  // Late tables have shorter stays. The first choice is kept in case the time changes back.
  const durationMinutes = fitDuration(request.time, request.durationMinutes);

  const setDate = (date: string) => {
    const next = slotsFor(date);
    // Keep the chosen time if that day still has it, otherwise the first seating.
    const time = next.some((slot) => slot.time === request.time) ? request.time : (next[0]?.time ?? "");
    setRequest({ ...request, date, time });
  };

  return (
    <form
      className="booking"
      onSubmit={(event) => {
        event.preventDefault();
        if (timeIsValid) onSubmit({ ...request, durationMinutes });
      }}
    >
      <div className="booking__row">
        <div className="booking__field">
          <label className="booking__label label" htmlFor={`${id}-date`}>
            Date
          </label>
          <input
            id={`${id}-date`}
            className="booking__input numerals"
            type="date"
            required
            min={min}
            max={max}
            value={request.date}
            onChange={(event) => event.target.value && setDate(event.target.value)}
          />
        </div>

        <div className="booking__field">
          <label className="booking__label label" htmlFor={`${id}-time`}>
            Time
          </label>
          <select
            id={`${id}-time`}
            className="booking__input numerals"
            required
            value={timeIsValid ? request.time : ""}
            onChange={(event) => setRequest({ ...request, time: event.target.value })}
            disabled={slots.length === 0}
          >
            {slots.length === 0 && <option value="">No seatings left today</option>}
            {groupByService(slots).map(([service, group]) => (
              <optgroup key={service} label={service}>
                {group.map((slot) => (
                  <option key={slot.time} value={slot.time}>
                    {timeLabel(slot.time)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="booking__field">
          <label className="booking__label label" htmlFor={`${id}-for`}>
            For
          </label>
          <select
            id={`${id}-for`}
            className="booking__input"
            value={durationMinutes}
            onChange={(event) => setRequest({ ...request, durationMinutes: Number(event.target.value) as DurationMinutes })}
          >
            {durationsFor(request.time).map((minutes) => (
              <option key={minutes} value={minutes}>
                {durationLabel(minutes)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="booking__guests">
        <legend className="booking__label label">Guests</legend>
        <div className="booking__chips">
          {Array.from({ length: MAX_GUESTS }, (_, i) => i + 1).map((count) => (
            <label key={count} className="booking__chip numerals">
              <input
                type="radio"
                name={`${id}-guests`}
                value={count}
                checked={request.guestCount === count}
                onChange={() => setRequest({ ...request, guestCount: count })}
              />
              <span>{count}</span>
            </label>
          ))}
        </div>
        {request.guestCount > 2 && <p className="booking__hint">The tables by the lake windows seat two.</p>}
        <p className="booking__hint">
          Tables from 18.00 to 22.30, and we close at 23.55. Booking for more than six? Call us on{" "}
          <a className="numerals tap" href={RESTAURANT_PHONE_LINK}>
            {RESTAURANT_PHONE}
          </a>{" "}
          and we'll set up the long table.
        </p>
      </fieldset>

      <div className="booking__actions">
        <button type="submit" className="button booking__submit" disabled={!timeIsValid}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Keep my choice
          </button>
        )}
      </div>
    </form>
  );
}
