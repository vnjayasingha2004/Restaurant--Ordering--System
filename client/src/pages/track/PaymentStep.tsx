// Ownership: Member 1 (project owner) — UI/UX.
//
// Shown on the tracking page while an order still has to be paid online.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { describeFailure } from "../../services/api";
import { openPaymentPage, startPayment } from "../../services/paymentService";
import type { TrackingOrder } from "../../types/order";

const CHECKING_FOR = 45000;

export function PaymentStep({ order, trackingToken }: { order: TrackingOrder; trackingToken: string }) {
  const [params] = useSearchParams();
  const result = params.get("payment");
  const [checking, setChecking] = useState(result === "done");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Back from PayHere: its message to the kitchen can take a few seconds.
  useEffect(() => {
    if (!checking) return;
    const timer = window.setTimeout(() => setChecking(false), CHECKING_FOR);
    return () => window.clearTimeout(timer);
  }, [checking]);

  // The Back button can bring this page back as it was left, button and all.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const failed = order.paymentStatus === "failed";

  if (checking && !failed) {
    return (
      <p className="order-track__payment" role="status">
        Checking your payment. This usually takes a few seconds.
      </p>
    );
  }

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      openPaymentPage(await startPayment(trackingToken));
    } catch (failure) {
      setError(describeFailure(failure).message);
      setBusy(false);
    }
  };

  return (
    <div className="order-track__payment">
      <p role="status">
        {failed
          ? "That payment didn't go through. You can try again, or use another card."
          : result === "done"
            ? "We haven't heard about your payment yet. If you did pay, please call us before you pay again."
            : result === "stopped"
              ? "You left before paying. Your order is still here."
              : "The kitchen starts once your payment is through."}
      </p>
      {error && <p className="order-track__error">{error}</p>}
      <button type="button" className="button" onClick={pay} disabled={busy} aria-busy={busy}>
        {busy ? "Opening PayHere…" : "Pay now"}
      </button>
    </div>
  );
}
