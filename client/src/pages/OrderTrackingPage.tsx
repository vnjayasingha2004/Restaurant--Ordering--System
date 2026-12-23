// Ownership: Member 1 (project owner) — UI/UX.
import { Link, useParams } from "react-router-dom";

import { BRAND } from "../config/brand";
import { clockTime, TYPE_LABEL } from "../lib/orderStatus";
import { findSavedOrder, getSavedOrders } from "../services/orderService";
import type { SavedOrder } from "../types/order";
import { TrackingView } from "./track/TrackingView";
import { PREVIEW_HOME, useLiveTracking, usePreviewTracking } from "./track/useTracking";
import "./track/Track.css";

function LiveOrder({ saved }: { saved: SavedOrder }) {
  const tracking = useLiveTracking(saved);
  return <TrackingView tracking={tracking} home={saved.home} address={saved.address} />;
}

function PreviewOrder() {
  const tracking = usePreviewTracking();
  return <TrackingView tracking={tracking} home={PREVIEW_HOME} isPreview />;
}

function OrderList() {
  const orders = getSavedOrders();

  return (
    <section className="order-track-list container">
      <p className="label order-track__eyebrow">Your orders</p>
      <h1 className="order-track-list__title">Where's my food?</h1>
      {orders.length === 0 ? (
        <>
          <p className="order-track__lead">Orders you place on this device show up here, so you can follow them live.</p>
          <Link className="button" to="/menu">
            See the menu
          </Link>
        </>
      ) : (
        <ul className="order-track-list__orders" role="list">
          {orders.map((order) => (
            <li key={order.orderNumber}>
              <Link className="order-track-list__order" to={`/track/${order.orderNumber}`}>
                <span className="numerals">{order.orderNumber}</span>
                <span>{TYPE_LABEL[order.orderType]}</span>
                <span className="numerals">{clockTime(order.placedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const saved = orderNumber ? findSavedOrder(orderNumber) : undefined;
  const isPreview = import.meta.env.DEV && orderNumber === "preview";

  return (
    <>
      <title>{`${orderNumber ? `Order ${orderNumber}` : "Your orders"} · ${BRAND.name}`}</title>
      {isPreview ? (
        <PreviewOrder />
      ) : !orderNumber ? (
        <OrderList />
      ) : saved ? (
        <LiveOrder key={saved.orderNumber} saved={saved} />
      ) : (
        <section className="order-track-list container">
          <p className="label order-track__eyebrow">Order {orderNumber}</p>
          <h1 className="order-track-list__title">Open this on the device you ordered from</h1>
          <p className="order-track__lead">
            For your privacy, only the phone or computer that placed the order can follow it.
          </p>
          <Link className="button button--ghost" to="/track">
            Your orders
          </Link>
        </section>
      )}
    </>
  );
}
