// Ownership: Member 1 (project owner) — UI/UX.
import { useEffect, useRef, useState } from "react";

import { RESTAURANT_LOCATION } from "../../config/restaurant";
import { distanceInMetres, findRoute, type Route } from "../../lib/map";
import { expectedAt, isClosed } from "../../lib/orderStatus";
import { describeFailure } from "../../services/api";
import { emitWithReply, getLiveSocket } from "../../services/liveUpdates";
import { cancelOrder, getTracking } from "../../services/orderService";
import type { LatLng, OrderStatus, SavedOrder, TrackingOrder } from "../../types/order";

export type Tracking = {
  order: TrackingOrder | null;
  rider: LatLng | null;
  live: boolean;
  error: string | null;
  /** Only while the kitchen hasn't accepted it yet. */
  cancel?: () => Promise<void>;
  /** For paying online from this page. */
  trackingToken?: string;
};

export function useLiveTracking(saved: SavedOrder): Tracking {
  const [order, setOrder] = useState<TrackingOrder | null>(null);
  const [rider, setRider] = useState<LatLng | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unpaid = order?.status === "awaiting_payment";

  useEffect(() => {
    const controller = new AbortController();

    const load = () =>
      getTracking(saved.trackingToken, controller.signal)
        .then((fresh) => {
          setOrder(fresh);
          setRider(fresh.riderLocation ? { lat: fresh.riderLocation.lat, lng: fresh.riderLocation.lng } : null);
          setError(null);
        })
        .catch((failure) => {
          if (controller.signal.aborted) return;
          const reason = describeFailure(failure);
          setError(reason.kind === "unreachable" ? "We can't reach the kitchen right now. Trying again…" : reason.message);
        });

    const socket = getLiveSocket();
    const watch = () => emitWithReply("order:watch", saved.trackingToken).then((reply) => setLive(reply.success));

    const onStatus = (payload: { orderNumber: string }) => {
      if (payload.orderNumber === saved.orderNumber) load();
    };
    const onRider = (payload: { orderNumber: string; lat: number; lng: number }) => {
      if (payload.orderNumber === saved.orderNumber) setRider({ lat: payload.lat, lng: payload.lng });
    };
    const onDisconnect = () => setLive(false);

    load();
    watch();
    socket.on("connect", watch);
    socket.on("disconnect", onDisconnect);
    socket.on("order:status-updated", onStatus);
    socket.on("order:rider-location", onRider);
    const poll = window.setInterval(load, unpaid ? 5000 : 30000);

    return () => {
      controller.abort();
      window.clearInterval(poll);
      socket.off("connect", watch);
      socket.off("disconnect", onDisconnect);
      socket.off("order:status-updated", onStatus);
      socket.off("order:rider-location", onRider);
    };
  }, [saved.orderNumber, saved.trackingToken, unpaid]);

  const cancel = async () => {
    try {
      setOrder(await cancelOrder(saved.trackingToken));
      setError(null);
    } catch (failure) {
      setError(describeFailure(failure).message);
    }
  };

  return {
    order,
    rider,
    live,
    error,
    cancel: order && ["awaiting_payment", "pending"].includes(order.status) ? cancel : undefined,
    trackingToken: saved.trackingToken,
  };
}

export const PREVIEW_HOME: LatLng = { lat: 6.9106, lng: 79.8662 };

const PREVIEW_STEPS: OrderStatus[] = ["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery"];

export function usePreviewTracking(): Tracking {
  const [order, setOrder] = useState<TrackingOrder | null>(null);
  const [rider, setRider] = useState<LatLng | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timers: number[] = [];
    const placedAt = new Date().toISOString();
    const history: TrackingOrder["statusHistory"] = [];

    const moveTo = (status: OrderStatus) => {
      history.push({ status, changedAt: new Date().toISOString() });
      setOrder({
        orderNumber: "LK-PREVIEW",
        status,
        orderType: "delivery",
        items: [
          { name: "Chicken kottu", quantity: 2 },
          { name: "Cheese kottu", quantity: 1 },
          { name: "Faluda", quantity: 2 },
        ],
        totalAmount: 6150,
        riderLocation: null,
        statusHistory: [...history],
        createdAt: placedAt,
        updatedAt: new Date().toISOString(),
      });
    };

    PREVIEW_STEPS.forEach((status, index) => {
      timers.push(window.setTimeout(() => moveTo(status), index * 2500));
    });

    findRoute(RESTAURANT_LOCATION, PREVIEW_HOME, controller.signal)
      .then((route) => {
        const stops = route.path.filter((_, index) => index % Math.max(1, Math.floor(route.path.length / 40)) === 0);
        stops.push(PREVIEW_HOME);
        const start = PREVIEW_STEPS.length * 2500 - 2500;
        stops.forEach((stop, index) => {
          timers.push(window.setTimeout(() => setRider(stop), start + index * 1200));
        });
        timers.push(
          window.setTimeout(() => {
            setRider(null);
            moveTo("delivered");
          }, start + stops.length * 1200 + 1500),
        );
      })
      .catch(() => undefined);

    return () => {
      controller.abort();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return { order, rider, live: true, error: null };
}

export type Eta = {
  route?: LatLng[];
  arriveAt?: Date;
  seconds?: number;
  /** The time we gave has passed. */
  late?: boolean;
};

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** A fixed time stays put while you watch; only the minutes count down. */
function fromNow(at: Date | null, now: number): Eta {
  if (!at) return {};
  const seconds = (at.getTime() - now) / 1000;
  return seconds > 0 ? { arriveAt: at, seconds } : { arriveAt: at, seconds: 0, late: true };
}

type RouteFrom = Route & { from: LatLng; to: LatLng };

export function useEta(order: TrackingOrder | null, rider: LatLng | null, home: LatLng | undefined): Eta {
  const [route, setRoute] = useState<RouteFrom | null>(null);
  const requested = useRef<LatLng | null>(null);
  const now = useNow(15000);
  const status = order?.status;
  const isDelivery = order?.orderType === "delivery";
  const from = status === "out_for_delivery" && rider ? rider : RESTAURANT_LOCATION;
  const wantsRoute = Boolean(isDelivery && home && status && !isClosed(status));

  useEffect(() => {
    if (!wantsRoute || !home) return;
    if (requested.current && distanceInMetres(requested.current, from) < 120) return;
    requested.current = from;
    findRoute(from, home)
      .then((found) => setRoute({ ...found, from, to: home }))
      .catch(() => undefined);
  }, [wantsRoute, home, from]);

  if (!order || isClosed(order.status)) return {};

  if (order.orderType !== "delivery") return fromNow(expectedAt(order), now);

  if (!route || !home || route.to !== home) return {};

  const remaining = distanceInMetres(from, home);
  const total = distanceInMetres(route.from, home);
  const travel = total > 0 ? route.seconds * Math.min(1, remaining / total) : route.seconds;

  if (order.status === "out_for_delivery" && rider) {
    return { route: route.path, seconds: travel, arriveAt: new Date(now + travel * 1000) };
  }
  return { route: route.path, ...fromNow(expectedAt(order, travel), now) };
}
