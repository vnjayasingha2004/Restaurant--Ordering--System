// Ownership: Member 1 (project owner) — UI/UX.
//
// What delivery costs, straight from the server that adds it to the bill.
import { useEffect, useState } from "react";

import { getDeliveryFee } from "../services/orderService";

/** Whole rupees, or null until the server has answered. */
export function useDeliveryFee(): number | null {
  const [fee, setFee] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getDeliveryFee(controller.signal)
      .then(setFee)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return fee;
}
