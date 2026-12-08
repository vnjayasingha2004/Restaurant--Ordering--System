// Ownership: Member 1 (project owner) — UI/UX.
import { useParams } from "react-router-dom";

import { PageShell } from "./PageShell";

export function OrderTrackingPage() {
  const { orderId } = useParams();
  return (
    <PageShell
      title="Where's my food?"
      lead={
        orderId
          ? `Order ${orderId}: live status will appear here.`
          : "Order tracking shell. Live status updates for your order will appear here."
      }
      note="Needs the ordering API and a signed-in customer (Member 2's auth)."
    />
  );
}
