// Ownership: Member 1 (project owner) — UI/UX.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { LiveMap } from "../../components/map/LiveMap";
import { SplitReveal } from "../../components/motion/SplitReveal";
import { CheckIcon } from "../../components/ui/icons";
import { RESTAURANT_ADDRESS, RESTAURANT_LOCATION, RESTAURANT_PHONE, RESTAURANT_PHONE_LINK } from "../../config/restaurant";
import { EASE, gsap, useGSAP } from "../../lib/gsap";
import { googleMapsLink, minutesLabel } from "../../lib/map";
import { matchesMedia, MEDIA } from "../../lib/media";
import {
  clockTime,
  isClosed,
  isStopped,
  statusDetail,
  STATUS_HEADLINE,
  STATUS_LABEL,
  stepIndex,
  stepsFor,
} from "../../lib/orderStatus";
import { formatLkr } from "../../lib/price";
import type { LatLng } from "../../types/order";
import { PaymentStep } from "./PaymentStep";
import { useEta, type Tracking } from "./useTracking";

type TrackingViewProps = {
  tracking: Tracking;
  home?: LatLng;
  address?: string;
  isPreview?: boolean;
};

const count = (dishes: number) => `${dishes} ${dishes === 1 ? "dish" : "dishes"}`;

function CancelOrder({ onCancel }: { onCancel: () => Promise<void> }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      className="button button--ghost order-track__again"
      disabled={busy}
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setBusy(true);
        await onCancel();
        setBusy(false);
      }}
    >
      {busy ? "Cancelling…" : armed ? "Tap again to cancel" : "Cancel this order"}
    </button>
  );
}

export function TrackingView({ tracking, home, address, isPreview }: TrackingViewProps) {
  const { order, rider, live, error, cancel, trackingToken } = tracking;
  const eta = useEta(order, rider, home);
  const timelineRef = useRef<HTMLOListElement>(null);

  const steps = order ? stepsFor(order.orderType) : [];
  const current = order ? stepIndex(order.orderType, order.status) : -1;
  const progress = steps.length > 1 ? Math.max(0, current) / (steps.length - 1) : 0;

  useGSAP(
    () => {
      const line = timelineRef.current?.querySelector(".order-track-steps__fill");
      if (!line) return;
      gsap.to(line, {
        scaleY: progress,
        duration: matchesMedia(MEDIA.reducedMotion) ? 0 : 0.9,
        ease: EASE.inOut,
      });
    },
    { dependencies: [progress], scope: timelineRef },
  );

  if (!order) {
    return (
      <section className="order-track order-track--loading container" aria-busy="true">
        <p className="label order-track__eyebrow">Finding your order</p>
        {error ? <p className="order-track__error">{error}</p> : <p className="order-track__lead">One moment…</p>}
      </section>
    );
  }

  const stopped = isStopped(order.status);
  const closed = isClosed(order.status);
  const isDelivery = order.orderType === "delivery";
  const timeOf = (status: string) => order.statusHistory.findLast((entry) => entry.status === status)?.changedAt;

  return (
    <section className="order-track container" data-status={order.status}>
      <div className="order-track__panel">
        <div className="order-track__top">
          <p className="label order-track__eyebrow">
            Order <span className="numerals">{order.orderNumber}</span>
          </p>
          <p className="order-track__live label" data-live={live && !closed ? "true" : undefined}>
            <span className="order-track__live-dot" aria-hidden="true" />
            {closed ? "Finished" : live ? "Live" : "Reconnecting"}
          </p>
        </div>

        <div className="order-track__headline" aria-live="polite">
          <SplitReveal key={order.status} as="h1" by="words" immediate className="order-track__title">
            {STATUS_HEADLINE[order.status]}
          </SplitReveal>
          {stopped && order.rejectionReason && (
            <p className="order-track__reason">{order.rejectionReason}</p>
          )}
          <p className="order-track__lead">{statusDetail(order)}</p>
        </div>

        {order.status === "awaiting_payment" && trackingToken && <PaymentStep order={order} trackingToken={trackingToken} />}

        {eta.arriveAt && eta.seconds !== undefined && (
          <div className="order-track__eta">
            <p className="label order-track__eta-label">{isDelivery ? "Arriving around" : "Ready around"}</p>
            <p className="order-track__eta-time numerals">{clockTime(eta.arriveAt)}</p>
            <p className="order-track__eta-left">
              {eta.late ? "Any minute now. It's taking a little longer than usual." : `About ${minutesLabel(eta.seconds)} from now`}
            </p>
          </div>
        )}

        {!stopped && (
          <ol className="order-track-steps" ref={timelineRef} role="list">
            <span className="order-track-steps__rail" aria-hidden="true">
              <span className="order-track-steps__fill" />
            </span>
            {steps.map((step, index) => {
              const state = index < current || (closed && index === current) ? "done" : index === current ? "current" : "next";
              const at = timeOf(step);
              return (
                <li key={step} className="order-track-steps__step" data-state={state}>
                  <span className="order-track-steps__mark" aria-hidden="true">
                    {state === "done" && <CheckIcon />}
                  </span>
                  <span className="order-track-steps__name">{STATUS_LABEL[step]}</span>
                  <span className="order-track-steps__time numerals">{at ? clockTime(at) : ""}</span>
                  {state === "current" && <span className="visually-hidden"> (now)</span>}
                </li>
              );
            })}
          </ol>
        )}

        <details className="order-track__items">
          <summary>
            <span>
              {count(order.items.reduce((sum, item) => sum + item.quantity, 0))},{" "}
              <span className="numerals">{formatLkr(order.totalAmount)}</span>
            </span>
            <span className="order-track__items-toggle label">Details</span>
          </summary>
          <ul role="list">
            {order.items.map((item, index) => (
              <li key={index} className="order-track__bill-row">
                <span>
                  <span className="numerals">{item.quantity}×</span> {item.name}
                  {item.options && item.options.length > 0 && <small> {item.options.join(", ")}</small>}
                </span>
                {item.lineTotal !== undefined && <span className="numerals">{formatLkr(item.lineTotal)}</span>}
              </li>
            ))}
            {order.deliveryFee !== undefined && order.deliveryFee > 0 && (
              <li className="order-track__bill-row">
                <span>Delivery</span>
                <span className="numerals">{formatLkr(order.deliveryFee)}</span>
              </li>
            )}
            <li className="order-track__bill-row order-track__bill-total">
              <span>Total</span>
              <span className="numerals">{formatLkr(order.totalAmount)}</span>
            </li>
          </ul>
          {order.paymentMethod && !stopped && (
            <p className="order-track__bill-note">
              {order.paymentStatus === "paid" ? "Paid" : "To pay"} {order.paymentMethod === "online" ? "online" : `by ${order.paymentMethod}`}
              {order.paymentStatus === "paid" || order.paymentMethod === "online" ? "." : isDelivery ? ", to the rider." : ", at the counter."}
            </p>
          )}
          {address && <p className="order-track__bill-note">Going to {address}</p>}
          {order.notes && <p className="order-track__bill-note">Your note: “{order.notes}”</p>}
        </details>

        {error && <p className="order-track__error">{error}</p>}
        {isPreview && <p className="order-track__preview">Preview: a pretend order that plays a whole delivery.</p>}
        {cancel && (
          <div className="order-track__cancel">
            <CancelOrder onCancel={cancel} />
            <p className="order-track__bill-note">You can cancel until the kitchen accepts it. After that, call us.</p>
          </div>
        )}
        {!cancel && !closed && !isPreview && (
          <p className="order-track__bill-note">
            The kitchen has started, so this order can't be cancelled here. If something is wrong,{" "}
            <a className="link-draw numerals" href={RESTAURANT_PHONE_LINK}>
              call us
            </a>
            .
          </p>
        )}
        {closed && (
          <Link className="button button--ghost order-track__again" to="/menu">
            Order again
          </Link>
        )}
      </div>

      <div className="order-track__side" data-surface={isDelivery ? undefined : "dark"}>
        {isDelivery ? (
          <>
            <LiveMap
              className="order-track__map"
              kitchen={RESTAURANT_LOCATION}
              home={home}
              rider={order.status === "out_for_delivery" ? rider : null}
              route={eta.route}
              label={
                rider && order.status === "out_for_delivery"
                  ? "Map showing your rider on the way to you"
                  : "Map showing the kitchen and your address"
              }
            />
            <ul className="order-track__legend" role="list">
              <li data-pin="kitchen">Kitchen</li>
              {order.status === "out_for_delivery" && <li data-pin="rider">Your rider</li>}
              {home && <li data-pin="home">You</li>}
            </ul>
            {!home && (
              <p className="order-track__map-note">Your address pin is on the device you ordered from.</p>
            )}
          </>
        ) : (
          <div className="order-track__collect">
            <p className="label order-track__collect-label">Collect from</p>
            <p className="order-track__collect-place">{RESTAURANT_ADDRESS}</p>
            <p className="order-track__collect-text">
              Give your order number at the counter by the door. We keep it warm for you.
            </p>
            <a className="button" href={googleMapsLink(RESTAURANT_LOCATION)} target="_blank" rel="noreferrer">
              Directions
            </a>
          </div>
        )}
        <p className="order-track__call">
          Late, or something not right?{" "}
          <a className="link-draw numerals" href={RESTAURANT_PHONE_LINK}>
            Call us on {RESTAURANT_PHONE}
          </a>
        </p>
      </div>
    </section>
  );
}
