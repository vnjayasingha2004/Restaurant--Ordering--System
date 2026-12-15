// Ownership: Member 1 (project owner) — UI/UX.
//
// Live table updates for the reservation page: NOT CONNECTED YET.
//
// The server already emits reservation:created / reservation:cancelled, but
// only to the "staff" Socket.IO room, and those events carry customer data.
// Showing customers a table being taken while they look at the room needs a
// NEW public, anonymised event on the server, for example:
//
//   io.emit("tables:availability-changed", { tableNumber: "T04", startTime, blockedUntil })
//
// That is a server change and needs the project owner's approval, so this hook
// does nothing for now. When the event exists: connect with socket.io-client,
// and when a change overlaps the diner's slot call onChange() so the page
// refetches availability (it already knows how).
//
// TODO(Member 1): wire up once the public event is agreed.
import { useEffect } from "react";

import type { BookingRequest } from "../../types/reservation";

export function useTableAvailabilityUpdates(request: BookingRequest | null, onChange: () => void) {
  useEffect(() => {
    if (!request) return;
    // Intentionally empty: see the note above.
    void onChange;
  }, [request, onChange]);
}
