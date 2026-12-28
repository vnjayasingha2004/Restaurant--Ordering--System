// Ownership: Member 1 (project owner) — UI/UX.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { minutesAgo, paymentsToRefund, STATUS_LABEL, TYPE_LABEL } from "../../lib/orderStatus";
import { formatLkr } from "../../lib/price";
import { describeFailure } from "../../services/api";
import { emitWithReply, getLiveSocket } from "../../services/liveUpdates";
import { getStaffOrders, setOrderStatus } from "../../services/orderService";
import { markRefunded } from "../../services/paymentService";
import { useSession } from "../../services/session";
import type { OrderStatus, StaffOrder } from "../../types/order";
import { previewOrders } from "./preview";
import { useOrderAlerts } from "./useOrderAlerts";
import { WorkGate } from "./WorkLayout";

type Mode = "live" | "preview";

const COLUMNS: { id: string; title: string; statuses: OrderStatus[]; empty: string }[] = [
  { id: "new", title: "New", statuses: ["pending"], empty: "No new orders. They appear here the moment they come in." },
  { id: "kitchen", title: "In the kitchen", statuses: ["accepted", "preparing"], empty: "Nothing cooking." },
  {
    id: "ready",
    title: "Ready and on the way",
    statuses: ["ready_for_collection", "ready_for_pickup", "ready", "out_for_delivery"],
    empty: "Nothing waiting.",
  },
];

const DONE: OrderStatus[] = ["delivered", "collected", "served", "rejected", "cancelled"];

type StopStatus = "rejected" | "cancelled";

type Action = { label: string; status: OrderStatus; quiet?: boolean; askReason?: boolean; confirm?: boolean };

const REJECT_REASONS = [
  "The kitchen is too busy right now.",
  "A dish in this order has sold out.",
  "The address is outside our delivery area.",
  "The kitchen is about to close.",
];

const CANCEL_REASONS = [
  "Nobody was at the address.",
  "The customer asked us to cancel.",
  "The order was not collected.",
  "Something went wrong with this order. We are sorry.",
];

const REASONS: Record<StopStatus, string[]> = { rejected: REJECT_REASONS, cancelled: CANCEL_REASONS };

const PAYMENT_NOTE = { cash: "cash", card: "card", online: "paid online" };

const CANCEL: Action = { label: "Cancel", status: "cancelled", quiet: true, askReason: true };

function actionsFor(order: StaffOrder): Action[] {
  const andPaid = order.paymentMethod === "online" ? "" : " and paid";
  switch (order.status) {
    case "pending":
      return [
        { label: "Accept", status: "accepted" },
        { label: "Reject", status: "rejected", quiet: true, askReason: true },
      ];
    case "accepted":
      return [{ label: "Start cooking", status: "preparing" }, CANCEL];
    case "preparing":
      if (order.orderType === "takeaway") return [{ label: "Ready to collect", status: "ready_for_collection" }, CANCEL];
      if (order.orderType === "dine_in") return [{ label: "Ready", status: "ready" }, CANCEL];
      return [{ label: "Ready for rider", status: "ready_for_pickup" }, CANCEL];
    case "ready_for_collection":
      return [{ label: `Collected${andPaid}`, status: "collected" }, CANCEL];
    case "ready":
      return [{ label: "Served", status: "served" }];
    case "ready_for_pickup":
      return [CANCEL];
    case "out_for_delivery":
      return [
        { label: "Give to another rider", status: "ready_for_pickup", quiet: true, confirm: true },
        { label: `Delivered${andPaid}`, status: "delivered", quiet: true, confirm: true },
        CANCEL,
      ];
    default:
      return [];
  }
}

function waitingNote(order: StaffOrder): string | null {
  if (order.status === "ready_for_pickup") return "Waiting for a rider to take it.";
  if (order.status === "out_for_delivery") return order.rider ? `With ${order.rider.name}, ${order.rider.phone}` : "With the rider.";
  return null;
}

function useStaffOrders(mode: Mode) {
  const [orders, setOrders] = useState<StaffOrder[]>(() =>
    mode === "preview" ? previewOrders().filter((order) => order._id !== "p1") : [],
  );
  const [loading, setLoading] = useState(mode !== "preview");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(mode === "preview");

  const load = useCallback(() => {
    if (mode === "preview") return Promise.resolve();
    return getStaffOrders()
      .then((fresh) => {
        setOrders(fresh);
        setError(null);
      })
      .catch((failure) => setError(describeFailure(failure).message))
      .finally(() => setLoading(false));
  }, [mode]);

  useEffect(() => {
    if (mode === "preview") {
      const timer = window.setTimeout(() => setOrders((current) => [previewOrders()[0], ...current]), 6000);
      return () => window.clearTimeout(timer);
    }

    const socket = getLiveSocket();
    const join = () => emitWithReply("staff:join").then((reply) => setLive(reply.success));
    const onChange = () => load();
    const onDisconnect = () => setLive(false);

    load();
    join();
    socket.on("connect", join);
    socket.on("disconnect", onDisconnect);
    socket.on("order:created", onChange);
    socket.on("order:status-updated", onChange);
    const poll = window.setInterval(load, 30000);

    return () => {
      window.clearInterval(poll);
      socket.off("connect", join);
      socket.off("disconnect", onDisconnect);
      socket.off("order:created", onChange);
      socket.off("order:status-updated", onChange);
    };
  }, [mode, load]);

  const move = async (order: StaffOrder, status: OrderStatus, note?: string) => {
    if (mode === "preview") {
      setOrders((current) => current.map((item) => (item._id === order._id ? { ...item, status } : item)));
      return;
    }
    try {
      await setOrderStatus(order._id, status, note);
      setError(null);
    } catch (failure) {
      const reason = describeFailure(failure);
      setError(reason.kind === "rejected" && reason.status === 409 ? "Someone else just changed that order." : reason.message);
    }
    await load();
  };

  const refunded = async (order: StaffOrder) => {
    try {
      await markRefunded(order._id);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  return { orders, loading, error, live, move, refunded };
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function OrderCard({ order, now, fresh, onMove }: {
  order: StaffOrder;
  now: number;
  fresh: boolean;
  onMove: (status: OrderStatus, note?: string) => Promise<void>;
}) {
  const [choosing, setChoosing] = useState<StopStatus | null>(null);
  const [armed, setArmed] = useState<OrderStatus | null>(null);
  const [reason, setReason] = useState("");
  const [otherReason, setOtherReason] = useState("");
  const [busy, setBusy] = useState(false);
  const note = waitingNote(order);
  // An order paid online reaches the kitchen when the payment does.
  const arrivedAt = (order.paymentMethod === "online" && order.paidAt) || order.createdAt;
  const waitedLong = order.status === "pending" && now - new Date(arrivedAt).getTime() > 5 * 60000;

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(null), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const press = async (action: Action) => {
    if (action.askReason) {
      const status = action.status as StopStatus;
      setReason(REASONS[status][0]);
      setChoosing(status);
      return;
    }
    if (action.confirm && armed !== action.status) {
      setArmed(action.status);
      return;
    }
    setArmed(null);
    setBusy(true);
    await onMove(action.status);
    setBusy(false);
  };

  const stop = async () => {
    const note = reason === "other" ? otherReason.trim() : reason;
    if (!note || !choosing) return;
    setBusy(true);
    await onMove(choosing, note);
    setBusy(false);
    setChoosing(null);
  };

  return (
    <article className="order-card" data-type={order.orderType} data-status={order.status} data-fresh={fresh ? "true" : undefined}>
      <header className="order-card__head">
        <p className="order-card__number numerals">#{order.orderNumber.slice(-4)}</p>
        <p className="order-card__type label">{TYPE_LABEL[order.orderType]}</p>
        <p className="order-card__time" data-late={waitedLong ? "true" : undefined}>
          {minutesAgo(arrivedAt, now)}
        </p>
      </header>

      <ul className="order-card__items" role="list">
        {order.items.map((item, index) => (
          <li key={index}>
            <span className="order-card__qty numerals">{item.quantity}×</span>
            <span>
              {item.name}
              {item.selectedOptions && item.selectedOptions.length > 0 && (
                <small>{item.selectedOptions.map((option) => option.optionName).join(", ")}</small>
              )}
            </span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="order-card__notes">
          <span className="label">Note</span> {order.notes}
        </p>
      )}

      <footer className="order-card__foot">
        <p className="order-card__customer">
          {order.customerName} ·{" "}
          <a className="order-card__phone numerals tap" href={`tel:${order.customerPhone.replace(/\s/g, "")}`}>
            {order.customerPhone}
          </a>
          {" · "}
          <span className="numerals">{formatLkr(order.totalAmount)}</span> {PAYMENT_NOTE[order.paymentMethod]}
          {order.deliveryAddress && (
            <>
              <br />
              {order.deliveryAddress.addressLine1}, {order.deliveryAddress.city}
            </>
          )}
        </p>
        <div className="order-card__actions">
          {note && <p className="order-card__note">{note}</p>}
          {actionsFor(order).map((action) => (
            <button
              key={action.status}
              type="button"
              className={`button ${action.quiet ? "button--ghost order-card__quiet" : ""}`}
              disabled={busy}
              onClick={() => press(action)}
            >
              {armed === action.status ? "Tap again to confirm" : action.label}
            </button>
          ))}
        </div>
        {choosing && (
          <fieldset className="reject-reason">
            <legend className="label">
              {choosing === "rejected" ? "Why can't we take it?" : "Why is it cancelled?"} The customer sees this.
            </legend>
            {REASONS[choosing].map((text) => (
              <label key={text} className="reject-reason__option">
                <input type="radio" name={`reason-${order._id}`} checked={reason === text} onChange={() => setReason(text)} />
                {text}
              </label>
            ))}
            <label className="reject-reason__option">
              <input type="radio" name={`reason-${order._id}`} checked={reason === "other"} onChange={() => setReason("other")} />
              Something else
            </label>
            {reason === "other" && (
              <input
                className="reject-reason__other"
                aria-label="Reason for the customer"
                maxLength={200}
                autoFocus
                value={otherReason}
                onChange={(event) => setOtherReason(event.target.value)}
              />
            )}
            <div className="order-card__actions">
              <button
                type="button"
                className="button reject-reason__confirm"
                disabled={busy || (reason === "other" && !otherReason.trim())}
                onClick={stop}
              >
                {choosing === "rejected" ? "Reject order" : "Cancel order"}
              </button>
              <button type="button" className="button button--ghost order-card__quiet" onClick={() => setChoosing(null)}>
                Keep it
              </button>
            </div>
          </fieldset>
        )}
      </footer>
    </article>
  );
}

/** A new order rings again every minute until someone accepts or rejects it. */
const RING_AGAIN = 60_000;

const newOrderMessage = (order: StaffOrder) => {
  const dishes = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return {
    title: "New order",
    body: `#${order.orderNumber.slice(-4)}, ${dishes} ${dishes === 1 ? "dish" : "dishes"}, ${TYPE_LABEL[order.orderType].toLowerCase()}`,
  };
};

function Board({ mode }: { mode: Mode }) {
  const { orders, loading, error, live, move, refunded } = useStaffOrders(mode);
  const session = useSession();
  const isAdmin = session.status === "signed-in" && session.user.role === "admin";
  const now = useNow();
  const newOrders = useMemo(() => orders.filter((order) => order.status === "pending"), [orders]);
  const alerts = useOrderAlerts(newOrders, loading, newOrderMessage, RING_AGAIN);
  const [filter, setFilter] = useState<"all" | "delivery" | "takeaway">("all");
  const known = useRef<Set<string> | null>(null);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (loading) return;
    const ids = orders.map((order) => order._id);
    const before = known.current;
    known.current = new Set(ids);
    if (!before) return;
    const added = ids.filter((id) => !before.has(id));
    if (added.length === 0) return;
    setFreshIds(new Set(added));
    window.setTimeout(() => setFreshIds(new Set()), 5000);
  }, [orders, loading]);

  const shown = orders.filter((order) => filter === "all" || order.orderType === filter);
  const done = shown.filter((order) => DONE.includes(order.status));
  const refunds = orders.filter((order) => paymentsToRefund(order) > 0);

  return (
    <div className="kitchen-board">
      <title>{newOrders.length > 0 ? `(${newOrders.length}) Kitchen orders` : "Kitchen orders"}</title>
      <div className="kitchen-board__top">
        <div>
          <h1 className="kitchen-board__title">Kitchen orders</h1>
          <p className="kitchen-board__live label" data-live={live ? "true" : undefined}>
            <span className="kitchen-board__live-dot" aria-hidden="true" />
            {mode === "preview" ? "Preview with sample orders" : live ? "Live" : "Reconnecting…"}
          </p>
        </div>
        <div className="kitchen-board__filters" role="group" aria-label="Show">
          {(["all", "delivery", "takeaway"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className="kitchen-board__filter"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value === "all" ? "All" : TYPE_LABEL[value]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="work-error" role="alert">
          {error}
        </p>
      )}

      <section className="work-alerts kitchen-board__alerts" aria-label="Sound alerts">
        <p>
          {alerts.on
            ? "Alerts are on. This screen rings for each new order, and every minute until it's accepted."
            : "Turn on alerts so this screen rings when an order comes in."}
        </p>
        <button type="button" className={`button ${alerts.on ? "button--ghost" : ""}`} onClick={alerts.on ? alerts.turnOff : alerts.turnOn}>
          {alerts.on ? "Turn off" : "Turn on alerts"}
        </button>
      </section>

      {refunds.length > 0 && (
        <section className="refunds" aria-labelledby="refunds-title">
          <h2 id="refunds-title" className="label">
            To refund ({refunds.length})
          </h2>
          <p>These guests paid online, but their order was stopped or they paid twice. {isAdmin ? "Refund them in PayHere first, then mark it here." : "Tell a manager, who can refund them in PayHere."}</p>
          <ul role="list">
            {refunds.map((order) => (
              <li key={order._id}>
                <span className="numerals">{order.orderNumber}</span>
                <span>{order.customerName}</span>
                <span className="numerals">
                  {formatLkr(order.totalAmount)}
                  {paymentsToRefund(order) > 1 && ` × ${paymentsToRefund(order)}`}
                </span>
                {(order.extraPayments ?? []).some((payment) => !payment.refundedAt) && <span>Paid twice</span>}
                {isAdmin && (
                  <button type="button" className="button button--ghost order-card__quiet" onClick={() => refunded(order)}>
                    Mark as refunded
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading ? (
        <p className="work-empty">Loading orders…</p>
      ) : (
        <div className="kitchen-board__columns">
          {COLUMNS.map((column) => {
            const items = shown.filter((order) => column.statuses.includes(order.status));
            return (
              <section key={column.id} className="kitchen-board__column" data-column={column.id} aria-labelledby={`col-${column.id}`}>
                <h2 id={`col-${column.id}`} className="kitchen-board__column-title label">
                  {column.title} <span className="kitchen-board__count numerals">{items.length}</span>
                </h2>
                {items.length === 0 ? (
                  <p className="kitchen-board__empty">{column.empty}</p>
                ) : (
                  items.map((order) => (
                    <OrderCard
                      key={order._id}
                      order={order}
                      now={now}
                      fresh={freshIds.has(order._id)}
                      onMove={(status, note) => move(order, status, note)}
                    />
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}

      {done.length > 0 && (
        <details className="kitchen-board__done">
          <summary className="label">Finished ({done.length})</summary>
          <ul role="list">
            {done.map((order) => (
              <li key={order._id}>
                <span className="numerals">#{order.orderNumber.slice(-4)}</span>
                <span>{order.customerName}</span>
                <span>{STATUS_LABEL[order.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function StaffPage() {
  return (
    <WorkGate roles={["staff", "admin"]} title="Kitchen orders">
      {(mode) => <Board mode={mode} />}
    </WorkGate>
  );
}
