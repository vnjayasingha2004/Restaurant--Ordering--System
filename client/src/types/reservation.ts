// Ownership: Member 1 (project owner) — UI/UX.
//
// Reservation contract with the Express API (server/src/modules/reservations).
//
//   GET  /api/reservations/availability?startTime&durationMinutes&guestCount
//        public; returns ONLY the tables free for that slot and party size.
//   POST /api/reservations   (customer only; 401 until sign-in exists)
//        body: { tableId, startTime, durationMinutes, guestCount, notes? }
//
// Table numbers ("T01") are the link between the database and the 3D model:
// the model's "Table_T01" and the floor plan's tableNumber "T01".

export const DURATIONS = [60, 90, 120, 180, 240] as const;
export type DurationMinutes = (typeof DURATIONS)[number];

/** What the diner asks for before walking in. */
export interface BookingRequest {
  /** YYYY-MM-DD, Colombo date. */
  date: string;
  /** HH:MM, Colombo time. */
  time: string;
  guestCount: number;
  durationMinutes: DurationMinutes;
}

/** One free table, as the availability endpoint returns it. */
export interface AvailableTable {
  _id: string;
  tableNumber: string;
  capacity: number;
}

export interface CreateReservationBody {
  tableId: string;
  /** ISO 8601 with offset, e.g. 2026-12-12T19:00:00+05:30. */
  startTime: string;
  durationMinutes: DurationMinutes;
  guestCount: number;
  notes?: string;
  /** A bottle from the cellar collection to have waiting, e.g. "Barolo 2016". */
  cellarPick?: string;
}

export interface Reservation {
  _id: string;
  customerId: string;
  tableId: string;
  startTime: string;
  endTime: string;
  durationMinutes: DurationMinutes;
  guestCount: number;
  notes?: string;
  cellarPick?: string;
  status: string;
}
