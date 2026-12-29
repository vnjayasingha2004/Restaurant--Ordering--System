// Ownership: Member 1 (project owner) — UI/UX.
//
// Your orders, and one order live. Orders are found on this device, and for a
// signed-in customer also in their account.
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { BRAND } from "../config/brand";
import { dayAndTime, STATUS_LABEL, TYPE_LABEL } from "../lib/orderStatus";
import { findSavedOrder, fromAccount, getMyOrders, getSavedOrders } from "../services/orderService";
import { signInHref, useSession } from "../services/session";
import type { AccountOrder, SavedOrder } from "../types/order";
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

type Mine = { status: "loading" | "signed-out" | "failed" } | { status: "ready"; orders: AccountOrder[] };

/** The signed-in customer's orders. */
function useMyOrders(): Mine {
  const session = useSession();
  const [answer, setAnswer] = useState<{ id: string; orders: AccountOrder[] | null } | null>(null);
  const id = session.status === "signed-in" && session.user.role === "customer" ? session.user.id : null;

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    getMyOrders(controller.signal)
      .then((orders) => setAnswer({ id, orders }))
      .catch(() => {
        if (!controller.signal.aborted) setAnswer({ id, orders: null });
      });
    return () => controller.abort();
  }, [id]);

  if (session.status === "loading") return { status: "loading" };
  if (!id) return { status: "signed-out" };
  if (answer?.id !== id) return { status: "loading" };
  return answer.orders ? { status: "ready", orders: answer.orders } : { status: "failed" };
}

type Row = Pick<SavedOrder, "orderNumber" | "orderType" | "placedAt"> & Partial<Pick<AccountOrder, "status">> & { opens: boolean };

function listRows(saved: SavedOrder[], mine: AccountOrder[]): Row[] {
  const rows: Row[] = mine.map((order) => ({ ...order, placedAt: order.createdAt, opens: order.trackingToken !== null }));
  const onlyHere = saved.filter((order) => !mine.some((other) => other.orderNumber === order.orderNumber));
  return [...rows, ...onlyHere.map((order) => ({ ...order, opens: true }))].sort((a, b) => b.placedAt.localeCompare(a.placedAt));
}

function OrderRow({ order }: { order: Row }) {
  const text = (
    <>
      <span className="numerals">{order.orderNumber}</span>
      <span>{order.status ? `${TYPE_LABEL[order.orderType]}, ${STATUS_LABEL[order.status].toLowerCase()}` : TYPE_LABEL[order.orderType]}</span>
      <span className="numerals">{dayAndTime(order.placedAt)}</span>
    </>
  );
  if (!order.opens) return <div className="order-track-list__order">{text}</div>;
  return (
    <Link className="order-track-list__order" to={`/track/${order.orderNumber}`}>
      {text}
    </Link>
  );
}

/** Not on this device: look in the account before giving up. */
function AccountOrderPage({ orderNumber }: { orderNumber: string }) {
  const mine = useMyOrders();
  const { pathname } = useLocation();
  // Kept as it is once found, so the live view isn't restarted by a new object.
  const [found, setFound] = useState<SavedOrder>();
  if (!found && mine.status === "ready") {
    const order = mine.orders.find((item) => item.orderNumber === orderNumber);
    const saved = order && fromAccount(order);
    if (saved) setFound(saved);
  }

  if (found) return <LiveOrder saved={found} />;

  return (
    <section className="order-track-list container" aria-busy={mine.status === "loading"}>
      <p className="label order-track__eyebrow">Order {orderNumber}</p>
      {mine.status === "loading" ? (
        <p className="order-track__lead">Finding your order…</p>
      ) : (
        <>
          <h1 className="order-track-list__title">Open this on the device you ordered from</h1>
          <p className="order-track__lead">
            For your privacy, an order can only be followed on the phone or computer that placed it, or from the account it
            was placed with.
          </p>
          <div className="order-track-list__actions">
            {mine.status === "signed-out" && (
              <Link className="button" to={signInHref(pathname)}>
                Sign in
              </Link>
            )}
            <Link className="button button--ghost" to="/track">
              Your orders
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

function OrderList() {
  const mine = useMyOrders();
  const orders = listRows(getSavedOrders(), mine.status === "ready" ? mine.orders : []);

  return (
    <section className="order-track-list container">
      <p className="label order-track__eyebrow">Your orders</p>
      <h1 className="order-track-list__title">Where's my food?</h1>
      {orders.length === 0 && mine.status === "loading" ? (
        <p className="order-track__lead">One moment…</p>
      ) : orders.length === 0 ? (
        <>
          <p className="order-track__lead">
            {mine.status === "ready"
              ? "You haven't ordered yet. Your orders show up here, so you can follow them live."
              : "Orders you place on this device show up here, so you can follow them live."}
          </p>
          <Link className="button" to="/menu">
            See the menu
          </Link>
        </>
      ) : (
        <ul className="order-track-list__orders" role="list">
          {orders.map((order) => (
            <li key={order.orderNumber}>
              <OrderRow order={order} />
            </li>
          ))}
        </ul>
      )}
      {mine.status === "failed" && (
        <p className="order-track__lead" role="alert">
          We couldn't load the orders in your account. Please try again in a moment.
        </p>
      )}
      {mine.status === "signed-out" && (
        <p className="order-track__bill-note">
          Were you signed in when you ordered?{" "}
          <Link className="link-draw" to={signInHref("/track")}>
            Sign in
          </Link>{" "}
          to see all your orders.
        </p>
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
        <AccountOrderPage key={orderNumber} orderNumber={orderNumber} />
      )}
    </>
  );
}
