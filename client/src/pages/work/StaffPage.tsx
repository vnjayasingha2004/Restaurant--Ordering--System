// Ownership: Member 1 (project owner) — UI/UX.
import { useCallback, useEffect, useRef, useState } from "react";

import { minutesAgo, STATUS_LABEL, TYPE_LABEL } from "../../lib/orderStatus";
import { formatLkr } from "../../lib/price";
import { describeFailure } from "../../services/api";
import { emitWithReply, getLiveSocket } from "../../services/liveUpdates";
import { getStaffOrders, setOrderStatus } from "../../services/orderService";
import type { OrderStatus, StaffOrder } from "../../types/order";
import { previewOrders } from "./preview";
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

type Action = { label: string; status: OrderStatus; quiet?: boolean; confirm?: string };

function actionsFor(order: StaffOrder): Action[] {
  switch (order.status) {
    case "pending":
      return [
        { label: "Accept", status: "accepted" },
        { label: "Reject", status: "rejected", quiet: true, confirm: "Tap again to reject" },
      ];
    case "accepted":
      return [{ label: "Start cooking", status: "preparing" }];
    case "preparing":
      if (order.orderType === "takeaway") return [{ label: "Ready to collect", status: "ready_for_collection" }];
      if (order.orderType === "dine_in") return [{ label: "Ready", status: "ready" }];
      return [];
    case "ready_for_collection":
    case "ready_for_pickup":
      return [{ label: "Collected", status: "collected" }];
    case "ready":
      return [{ label: "Served", status: "served" }];
    default:
      return [];
  }
}

function waitingNote(order: StaffOrder): string | null {
  if (order.orderType === "delivery" && order.status === "preparing") return "A rider picks it up when it's ready.";
  if (order.status === "out_for_delivery") return "With the rider.";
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

  const move = async (order: StaffOrder, status: OrderStatus) => {
    if (mode === "preview") {
      setOrders((current) => current.map((item) => (item._id === order._id ? { ...item, status } : item)));
      return;
    }
    try {
      await setOrderStatus(order._id, status);
      setError(null);
    } catch (failure) {
      const reason = describeFailure(failure);
      setError(reason.kind === "rejected" && reason.status === 409 ? "Someone else just changed that order." : reason.message);
    }
    await load();
  };

  return { orders, loading, error, live, move };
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
  onMove: (status: OrderStatus) => Promise<void>;
}) {
  const [armed, setArmed] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const note = waitingNote(order);
  const waitedLong = order.status === "pending" && now - new Date(order.createdAt).getTime() > 5 * 60000;

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(null), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const press = async (action: Action) => {
    if (action.confirm && armed !== action.status) {
      setArmed(action.status);
      return;
    }
    setBusy(true);
    await onMove(action.status);
    setBusy(false);
    setArmed(null);
  };

  return (
    <article className="order-card" data-type={order.orderType} data-fresh={fresh ? "true" : undefined}>
      <header className="order-card__head">
        <p className="order-card__number numerals">#{order.orderNumber.slice(-4)}</p>
        <p className="order-card__type label">{TYPE_LABEL[order.orderType]}</p>
        <p className="order-card__time" data-late={waitedLong ? "true" : undefined}>
          {minutesAgo(order.createdAt, now)}
        </p>
      </header>

      <p className="order-card__customer">
        {order.customerName}
        <a className="order-card__phone numerals" href={`tel:${order.customerPhone.replace(/\s/g, "")}`}>
          {order.customerPhone}
        </a>
      </p>

      <ul className="order-card__items" role="list">
        {order.items.map((item, index) => (
          <li key={index}>
            <span className="order-card__qty numerals">{item.quantity}×</span>
            <span>
              {item.name}
              {item.selectedOptions && item.selectedOptions.length > 0 && (
                <small> · {item.selectedOptions.map((option) => option.optionName).join(", ")}</small>
              )}
            </span>
          </li>
        ))}
      </ul>

      {order.notes && <p className="order-card__notes">“{order.notes}”</p>}

      {order.deliveryAddress && (
        <p className="order-card__address">
          {order.deliveryAddress.addressLine1}, {order.deliveryAddress.city}
        </p>
      )}

      <footer className="order-card__foot">
        <p className="order-card__total numerals">
          {formatLkr(order.totalAmount)} <span className="order-card__pay">{order.paymentMethod === "cash" ? "Cash" : "Card"}</span>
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
              {armed === action.status && action.confirm ? action.confirm : action.label}
            </button>
          ))}
        </div>
      </footer>
    </article>
  );
}

function Board({ mode }: { mode: Mode }) {
  const { orders, loading, error, live, move } = useStaffOrders(mode);
  const now = useNow();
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
  const waiting = shown.filter((order) => order.status === "pending").length;

  return (
    <div className="kitchen-board">
      <title>{waiting > 0 ? `(${waiting}) Kitchen orders` : "Kitchen orders"}</title>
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
                      onMove={(status) => move(order, status)}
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
