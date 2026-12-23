// Ownership: Member 1 (project owner) — UI/UX.
//
// What delivery costs and whether paying online is switched on, straight from
// the server that adds up the bill.
import { useEffect, useState } from "react";

import { getCharges, type Charges } from "../services/orderService";

/** Null until the server has answered. */
export function useCharges(): Charges | null {
  const [charges, setCharges] = useState<Charges | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getCharges(controller.signal)
      .then(setCharges)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return charges;
}
