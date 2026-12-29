// Ownership: Member 1 (project owner) — UI/UX.
//
// Booking request helpers: Colombo dates and times, the seating slots, the
// request <-> URL round trip, and display labels. The restaurant keeps
// Colombo time (+05:30, no daylight saving), whatever the diner's clock says.
import { DURATIONS, type BookingRequest, type DurationMinutes } from "../../types/reservation.ts";

const TIMEZONE = "Asia/Colombo";
const OFFSET = "+05:30";
export const MAX_GUESTS = 6; // the largest table seats six
export const BOOK_AHEAD_DAYS = 60;
const FIRST_SEATING = 18 * 60; // 18.00
const LAST_SEATING = 22 * 60 + 30; // 22.30
const CLOSING = 23 * 60 + 55; // 23.55
const SLOT_STEP = 30;
const MIN_NOTICE = 30; // minutes from now

/** "2026-12-08" in Colombo, for a moment in time. */
export function colomboDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(at);
}

function colomboMinutes(at: Date): number {
  const [hours, minutes] = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(at)
    .split(":")
    .map(Number);
  return hours * 60 + minutes;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00${OFFSET}`);
  d.setUTCDate(d.getUTCDate() + days);
  return colomboDate(d);
}

const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export type Slot = { time: string; service: string };

/** Seating times for a date: every half hour from the first to the last evening seating. */
export function slotsFor(date: string, now = new Date()): Slot[] {
  const today = colomboDate(now);
  const earliest = date === today ? colomboMinutes(now) + MIN_NOTICE : -1;
  if (date < today) return [];
  const slots: Slot[] = [];
  for (let m = FIRST_SEATING; m <= LAST_SEATING; m += SLOT_STEP) {
    if (m >= earliest) slots.push({ time: toClock(m), service: "Dinner" });
  }
  return slots;
}

/** How long guests can stay from this time and still leave before we close. */
export function durationsFor(time: string): DurationMinutes[] {
  const [hours, minutes] = time.split(":").map(Number);
  const start = hours * 60 + minutes;
  return DURATIONS.filter((duration) => start + duration <= CLOSING);
}

/** The stay they asked for, or the longest one that still fits before closing. */
export function fitDuration(time: string, wanted: DurationMinutes): DurationMinutes {
  return durationsFor(time).findLast((duration) => duration <= wanted) ?? DURATIONS[0];
}

export function dateRange(now = new Date()): { min: string; max: string } {
  const min = colomboDate(now);
  return { min, max: addDays(min, BOOK_AHEAD_DAYS) };
}

/** The first date (today or later) that still has a seating, and its first slot. */
export function defaultRequest(now = new Date()): BookingRequest {
  let date = colomboDate(now);
  let slots = slotsFor(date, now);
  if (slots.length === 0) {
    date = addDays(date, 1);
    slots = slotsFor(date, now);
  }
  const dinner = slots.find((slot) => slot.time === "19:00");
  const { time } = dinner ?? slots[0];
  return { date, time, guestCount: 2, durationMinutes: fitDuration(time, 90) };
}

/** ISO start time with Colombo's offset, as the API wants it. */
export function startTimeOf(request: BookingRequest): string {
  return `${request.date}T${request.time}:00${OFFSET}`;
}

// ---------------------------------------------------------------- URL
// The request lives in the URL, so a refresh, the back button and the
// sign-in round trip all come back to the same tables.

export function requestFromSearch(params: URLSearchParams, now = new Date()): BookingRequest | null {
  const date = params.get("date");
  const time = params.get("time");
  const guestCount = Number(params.get("guests"));
  const durationMinutes = Number(params.get("for")) as DurationMinutes;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !time) return null;
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_GUESTS) return null;
  if (!DURATIONS.includes(durationMinutes)) return null;
  if (!slotsFor(date, now).some((slot) => slot.time === time)) return null;
  // An old link may ask for a stay that runs past closing: shorten it, keep the rest.
  return { date, time, guestCount, durationMinutes: fitDuration(time, durationMinutes) };
}

export function searchFromRequest(request: BookingRequest, table?: string): URLSearchParams {
  const params = new URLSearchParams({
    date: request.date,
    time: request.time,
    guests: String(request.guestCount),
    for: String(request.durationMinutes),
  });
  if (table) params.set("table", table);
  return params;
}

// ---------------------------------------------------------------- Labels

export function dateLabel(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, weekday: "short", day: "numeric", month: "short" }).format(
    new Date(`${date}T12:00:00${OFFSET}`),
  );
}

export function longDateLabel(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, weekday: "long", day: "numeric", month: "long" }).format(
    new Date(`${date}T12:00:00${OFFSET}`),
  );
}

/** Narrow screens, where the booking panel sits under the plan. */
export const STACKED = "(max-width: 63.99rem)";

/** "19:00" -> "19.00", the house style for times. */
export const timeLabel = (time: string) => time.replace(":", ".");

/** The Colombo clock time of a saved booking, "19.00". */
export function clockLabel(iso: string): string {
  return timeLabel(toClock(colomboMinutes(new Date(iso))));
}

export function durationLabel(minutes: DurationMinutes): string {
  const hours = minutes / 60;
  if (hours === 1) return "1 hour";
  if (hours === 1.5) return "1½ hours";
  return `${hours} hours`;
}

export const guestsLabel = (count: number) => (count === 1 ? "1 guest" : `${count} guests`);

export function summaryOf(request: BookingRequest): string {
  return `${dateLabel(request.date)} at ${timeLabel(request.time)}, ${guestsLabel(request.guestCount)}, ${durationLabel(request.durationMinutes)}`;
}

// ---------------------------------------------------------------- The note
// Kept for this visit, so it is still there after signing in.

const NOTE_KEY = "lakeside:booking-note";

export const readNote = () => sessionStorage.getItem(NOTE_KEY) ?? "";

export function keepNote(note: string) {
  if (note) sessionStorage.setItem(NOTE_KEY, note);
  else sessionStorage.removeItem(NOTE_KEY);
}
