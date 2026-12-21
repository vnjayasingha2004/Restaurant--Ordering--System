// Ownership: Member 1 (project owner) — UI/UX.
//
// Live table updates for the reservation page. The server sends a bare
// "tables:changed" to everyone whenever a booking is made, cancelled or moved,
// or a table changes state. It carries no booking details, so the page just
// asks for availability again. Bursts (a busy minute) are folded into one
// request.
import { useEffect } from "react";

import { getLiveSocket } from "../../services/liveUpdates";
import type { BookingRequest } from "../../types/reservation";

const WAIT_MS = 600;

export function useTableAvailabilityUpdates(request: BookingRequest | null, onChange: () => void) {
  const watching = request !== null;

  useEffect(() => {
    if (!watching) return;
    const socket = getLiveSocket();
    let timer: number | undefined;

    const onTablesChanged = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onChange, WAIT_MS);
    };

    socket.on("tables:changed", onTablesChanged);
    return () => {
      window.clearTimeout(timer);
      socket.off("tables:changed", onTablesChanged);
    };
  }, [watching, onChange]);
}
