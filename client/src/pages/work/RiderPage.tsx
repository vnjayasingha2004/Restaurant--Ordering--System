// Ownership: Member 1 (project owner) — UI/UX.
import { useCallback, useEffect, useRef, useState } from "react";

import { LiveMap } from "../../components/map/LiveMap";
import { RESTAURANT_LOCATION } from "../../config/restaurant";
import { distanceInMetres, googleMapsLink } from "../../lib/map";
import { minutesAgo } from "../../lib/orderStatus";
import { formatLkr } from "../../lib/price";
import { describeFailure } from "../../services/api";
import { emitWithReply, getLiveSocket } from "../../services/liveUpdates";
import { deliverOrder, getRiderLists, handBackOrder, pickUpOrder } from "../../services/orderService";
import type { LatLng, RiderLists, StaffOrder } from "../../types/order";
import { previewOrders } from "./preview";
import { useOrderAlerts } from "./useOrderAlerts";
import { WorkGate } from "./WorkLayout";

type Mode = "live" | "preview";
type Sharing = "off" | "starting" | "on" | "blocked" | "unsupported";

const SEND_EVERY_MS = 5000;
const PREVIEW_RIDER: LatLng = { lat: 6.9160, lng: 79.8552 };

function previewLists(): RiderLists {
  const sample = previewOrders();
  return {
    waiting: sample.filter((order) => order._id === "p3"),
    mine: sample.filter((order) => order._id === "p6"),
  };
}

function useRiderLists(mode: Mode) {
  const [lists, setLists] = useState<RiderLists>(() =>
    mode === "preview" ? previewLists() : { waiting: [], mine: [] },
  );
  const [loading, setLoading] = useState(mode !== "preview");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(mode === "preview");

  const load = useCallback(() => {
    if (mode === "preview") return Promise.resolve();
    return getRiderLists()
      .then((fresh) => {
        setLists(fresh);
        setError(null);
      })
      .catch((failure) => setError(describeFailure(failure).message))
      .finally(() => setLoading(false));
  }, [mode]);

  useEffect(() => {
    if (mode === "preview") return;

    const socket = getLiveSocket();
    const join = () => emitWithReply("rider:join").then((reply) => setLive(reply.success));
    const onChange = () => load();
    const onDisconnect = () => setLive(false);

    load();
    join();
    socket.on("connect", join);
    socket.on("disconnect", onDisconnect);
    socket.on("order:status-updated", onChange);
    const poll = window.setInterval(load, 30000);

    return () => {
      window.clearInterval(poll);
      socket.off("connect", join);
      socket.off("disconnect", onDisconnect);
      socket.off("order:status-updated", onChange);
    };
  }, [mode, load]);

  const pickUp = async (order: StaffOrder) => {
    if (mode === "preview") {
      setLists((current) => ({
        waiting: current.waiting.filter((item) => item._id !== order._id),
        mine: [...current.mine, { ...order, status: "out_for_delivery" }],
      }));
      return;
    }
    try {
      await pickUpOrder(order._id);
      setError(null);
    } catch (failure) {
      const reason = describeFailure(failure);
      setError(reason.kind === "rejected" && reason.status === 409 ? "Another rider has just taken that order." : reason.message);
    }
    await load();
  };

  const deliver = async (order: StaffOrder) => {
    if (mode === "preview") {
      setLists((current) => ({ ...current, mine: current.mine.filter((item) => item._id !== order._id) }));
      return;
    }
    try {
      await deliverOrder(order._id);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  const handBack = async (order: StaffOrder) => {
    if (mode === "preview") {
      setLists((current) => ({
        waiting: [...current.waiting, { ...order, status: "ready_for_pickup" }],
        mine: current.mine.filter((item) => item._id !== order._id),
      }));
      return;
    }
    try {
      await handBackOrder(order._id);
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
    await load();
  };

  return { lists, loading, error, live, pickUp, deliver, handBack };
}

function useLocationSharing(mode: Mode, orders: StaffOrder[], wanted: boolean) {
  const [fix, setFix] = useState<{ sharing: Sharing; position: LatLng | null }>({ sharing: "starting", position: null });
  const lastSent = useRef(0);
  const orderIds = orders.map((order) => order._id).join(",");
  const active = wanted && orderIds !== "";
  const canLocate = typeof navigator !== "undefined" && "geolocation" in navigator;

  useEffect(() => {
    if (!active || mode === "preview" || !canLocate) return;

    let wakeLock: WakeLockSentinel | null = null;
    // The phone drops the lock whenever the screen is left, so ask again on the way back.
    const keepAwake = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        ?.request("screen")
        .then((lock) => {
          wakeLock = lock;
        })
        .catch(() => undefined);
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    const watcher = navigator.geolocation.watchPosition(
      (found) => {
        const at = { lat: found.coords.latitude, lng: found.coords.longitude };
        setFix({ sharing: "on", position: at });
        if (Date.now() - lastSent.current < SEND_EVERY_MS) return;
        lastSent.current = Date.now();
        orderIds.split(",").forEach((orderId) => {
          emitWithReply("rider:location", { orderId, ...at });
        });
      },
      (problem) =>
        setFix((current) => ({
          ...current,
          sharing: problem.code === problem.PERMISSION_DENIED ? "blocked" : "starting",
        })),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    return () => {
      navigator.geolocation.clearWatch(watcher);
      document.removeEventListener("visibilitychange", keepAwake);
      wakeLock?.release().catch(() => undefined);
    };
  }, [mode, active, canLocate, orderIds]);

  if (!active) return { sharing: "off" as Sharing, position: null };
  if (mode === "preview") return { sharing: "on" as Sharing, position: PREVIEW_RIDER };
  if (!canLocate) return { sharing: "unsupported" as Sharing, position: null };
  return fix;
}

const SHARING_TEXT: Record<Sharing, string> = {
  off: "Customers only see the order status. Turn this on so they can follow you on the map.",
  starting: "Finding your location…",
  on: "Customers can see you on their map. Keep this screen open while you ride.",
  blocked: "Location is blocked. Allow it for this site in your browser settings, then try again.",
  unsupported: "This browser can't share your location.",
};

function Confirmable({ label, confirm, onPress, disabled, quiet }: {
  label: string;
  confirm: string;
  onPress: () => Promise<void>;
  disabled?: boolean;
  quiet?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      className={quiet ? "button button--ghost" : "button rider-card__main"}
      data-armed={armed ? "true" : undefined}
      disabled={disabled || busy}
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setBusy(true);
        await onPress();
        setBusy(false);
        setArmed(false);
      }}
    >
      {armed ? confirm : label}
    </button>
  );
}

function MyDelivery({ order, onDeliver, onHandBack }: {
  order: StaffOrder;
  onDeliver: () => Promise<void>;
  onHandBack: () => Promise<void>;
}) {
  const address = order.deliveryAddress;
  const destination = address?.location ?? `${address?.addressLine1 ?? ""}, ${address?.city ?? ""}`;

  return (
    <article className="rider-card rider-card--mine">
      <header className="rider-card__head">
        <p className="rider-card__number numerals">#{order.orderNumber.slice(-4)}</p>
        <p className="rider-card__pay" data-cash={order.paymentMethod === "cash" ? "true" : undefined}>
          {order.paymentMethod === "online" ? "Already paid" : order.paymentMethod === "cash" ? "Collect cash" : "Card machine"}{" "}
          <strong className="numerals">{formatLkr(order.totalAmount)}</strong>
        </p>
      </header>
      <p className="rider-card__name">{order.customerName}</p>
      {address && (
        <p className="rider-card__address">
          {address.addressLine1}, {address.city}
          {address.deliveryInstructions && <span className="rider-card__hint">{address.deliveryInstructions}</span>}
        </p>
      )}
      <div className="rider-card__tools">
        <a className="button button--ghost" href={googleMapsLink(destination)} target="_blank" rel="noreferrer">
          Directions
        </a>
        <a className="button button--ghost" href={`tel:${order.customerPhone.replace(/\s/g, "")}`}>
          Call
        </a>
      </div>
      <Confirmable label={order.paymentMethod === "online" ? "Delivered" : "Delivered and paid"} confirm="Tap again to confirm" onPress={onDeliver} />
      <Confirmable quiet label="I can't deliver this" confirm="Tap again to hand it back" onPress={onHandBack} />
    </article>
  );
}

function WaitingOrder({ order, onPickUp }: { order: StaffOrder; onPickUp: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const pin = order.deliveryAddress?.location;
  const km = pin ? (distanceInMetres(RESTAURANT_LOCATION, pin) / 1000).toFixed(1) : null;
  const dishes = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article className="rider-card">
      <header className="rider-card__head">
        <p className="rider-card__number numerals">#{order.orderNumber.slice(-4)}</p>
        <p className="rider-card__meta">{minutesAgo(order.createdAt)}</p>
      </header>
      <p className="rider-card__name">{order.deliveryAddress?.city ?? "Delivery"}</p>
      <p className="rider-card__meta">
        {dishes} {dishes === 1 ? "dish" : "dishes"}
        {km && <> · {km} km from the kitchen</>}
      </p>
      <button
        type="button"
        className="button rider-card__main"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onPickUp();
          setBusy(false);
        }}
      >
        Take this order
      </button>
    </article>
  );
}

const readyMessage = (order: StaffOrder) => ({
  title: "An order is ready to deliver",
  body: `#${order.orderNumber.slice(-4)} to ${order.deliveryAddress?.city ?? "the customer"}`,
});

function Deliveries({ mode }: { mode: Mode }) {
  const { lists, loading, error, live, pickUp, deliver, handBack } = useRiderLists(mode);
  const [wantSharing, setWantSharing] = useState(true);
  const { sharing, position } = useLocationSharing(mode, lists.mine, wantSharing);
  const alerts = useOrderAlerts(lists.waiting, loading, readyMessage);
  const next = lists.mine[0];

  return (
    <div className="rider">
      <title>{lists.waiting.length > 0 ? `(${lists.waiting.length}) Deliveries` : "Deliveries"}</title>
      <div className="rider__top">
        <h1 className="rider__title">Deliveries</h1>
        <p className="kitchen-board__live label" data-live={live ? "true" : undefined}>
          <span className="kitchen-board__live-dot" aria-hidden="true" />
          {mode === "preview" ? "Preview" : live ? "Live" : "Reconnecting…"}
        </p>
      </div>

      {error && (
        <p className="work-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="work-empty">Loading deliveries…</p>
      ) : (
        <>
          <section className="work-alerts">
            <p>
              {alerts.on
                ? "Alerts are on. Keep this screen open and it will ring when an order is ready."
                : "Turn on alerts so your phone rings when an order is ready."}
            </p>
            <button type="button" className="button button--ghost" onClick={alerts.on ? alerts.turnOff : alerts.turnOn}>
              {alerts.on ? "Turn off" : "Turn on alerts"}
            </button>
          </section>

          {lists.mine.length > 0 && (
            <section className="rider__share" data-surface="dark" aria-labelledby="share-title">
              <div className="rider__share-row">
                <h2 id="share-title" className="rider__share-title">
                  {sharing === "on" ? "Sharing your location" : "Location sharing"}
                </h2>
                <button
                  type="button"
                  className="rider__switch"
                  role="switch"
                  aria-checked={wantSharing}
                  aria-labelledby="share-title"
                  onClick={() => setWantSharing((value) => !value)}
                >
                  <span className="rider__switch-knob" />
                </button>
              </div>
              <p className="rider__share-text">{wantSharing ? SHARING_TEXT[sharing] : SHARING_TEXT.off}</p>
            </section>
          )}

          {next && (
            <LiveMap
              className="rider__map"
              kitchen={RESTAURANT_LOCATION}
              home={next.deliveryAddress?.location}
              rider={position}
              label="Map of your next drop-off"
            />
          )}

          <section className="rider__section" aria-labelledby="mine-title">
            <h2 id="mine-title" className="rider__section-title label">
              With you <span className="numerals">{lists.mine.length}</span>
            </h2>
            {lists.mine.length === 0 ? (
              <p className="kitchen-board__empty">Nothing on the bike. Take an order below.</p>
            ) : (
              lists.mine.map((order) => (
                <MyDelivery key={order._id} order={order} onDeliver={() => deliver(order)} onHandBack={() => handBack(order)} />
              ))
            )}
          </section>

          <section className="rider__section" aria-labelledby="waiting-title">
            <h2 id="waiting-title" className="rider__section-title label">
              Ready for pick-up <span className="numerals">{lists.waiting.length}</span>
            </h2>
            {lists.waiting.length === 0 ? (
              <p className="kitchen-board__empty">No orders waiting. New ones appear here as the kitchen finishes them.</p>
            ) : (
              lists.waiting.map((order) => <WaitingOrder key={order._id} order={order} onPickUp={() => pickUp(order)} />)
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function RiderPage() {
  return (
    <WorkGate roles={["courier"]} title="Deliveries">
      {(mode) => <Deliveries mode={mode} />}
    </WorkGate>
  );
}
