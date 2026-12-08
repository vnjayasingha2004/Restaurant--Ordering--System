// Ownership: Member 1 (project owner) — UI/UX.
//
// The reservation page's only door to the API.
//
// getAvailability() asks the real server. Development only: when the server
// (or its database) can't be reached, it answers from a demo table plan so
// the page can still be built and reviewed; the result says so (source:
// "demo") and the page shows a note. Production never falls back.
//
// createReservation() is never faked. Until sign-in exists (Member 2) the
// server answers 401 and the page shows "Sign in to confirm".
import { FLOOR_PLAN } from "../pages/reserve/roomLayout";
import { startTimeOf } from "../pages/reserve/booking";
import type { AvailableTable, BookingRequest, CreateReservationBody, Reservation } from "../types/reservation";
import { api, describeFailure, type ApiEnvelope, type ApiFailure } from "./api";

export type Availability = { tables: AvailableTable[]; source: "live" | "demo" };

export async function getAvailability(request: BookingRequest, signal?: AbortSignal): Promise<Availability> {
  try {
    const { data } = await api.get<ApiEnvelope<AvailableTable[]>>("/reservations/availability", {
      params: {
        startTime: startTimeOf(request),
        durationMinutes: request.durationMinutes,
        guestCount: request.guestCount,
      },
      signal,
    });
    return { tables: data.data, source: "live" };
  } catch (error) {
    const failure = describeFailure(error);
    if (import.meta.env.DEV && failure.kind === "unreachable" && !signal?.aborted) {
      console.warn("[reservations] API unreachable, using the demo table plan:", failure.message);
      return { tables: demoAvailability(request), source: "demo" };
    }
    throw failure;
  }
}

export type CreateResult = { ok: true; reservation: Reservation } | { ok: false; failure: ApiFailure };

export async function createReservation(body: CreateReservationBody): Promise<CreateResult> {
  try {
    const { data } = await api.post<ApiEnvelope<Reservation>>("/reservations", body);
    return { ok: true, reservation: data.data };
  } catch (error) {
    return { ok: false, failure: describeFailure(error) };
  }
}

/**
 * Development stand-in: tables big enough for the party, with a few taken.
 * Which ones are taken depends on the slot, so changing the time changes the room.
 */
function demoAvailability(request: BookingRequest): AvailableTable[] {
  const seed = [...`${request.date}${request.time}`].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 9973, 7);
  return FLOOR_PLAN.tables
    .filter((table) => table.seats >= request.guestCount)
    .filter((_, index) => (seed + index * 7) % 4 !== 0)
    .map((table, index) => ({
      _id: String(index + 1).padStart(24, "0"),
      tableNumber: table.tableNumber,
      capacity: table.seats,
    }));
}
