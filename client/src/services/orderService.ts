// Ownership: Member 1 (project owner) — UI/UX.
//
// Orders: checkout, tracking, the staff board and the rider's list.
// The tracking token never leaves this device except in the tracking request.
import { api, type ApiEnvelope } from "./api";
import type { OrderDraft } from "../providers/cart";
import type {
  CheckoutDetails,
  OrderStatus,
  RiderLists,
  SavedOrder,
  StaffOrder,
  TrackingOrder,
} from "../types/order";

const GUEST_KEY = "lakeside:guest-id";
const ORDERS_KEY = "lakeside:orders";

export function getGuestId(): string {
  let id = localStorage.getItem(GUEST_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(GUEST_KEY, id);
  }
  return id;
}

export function getSavedOrders(): SavedOrder[] {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function findSavedOrder(orderNumber: string): SavedOrder | undefined {
  return getSavedOrders().find((order) => order.orderNumber === orderNumber);
}

function saveOrder(order: SavedOrder) {
  const others = getSavedOrders().filter((saved) => saved.orderNumber !== order.orderNumber);
  localStorage.setItem(ORDERS_KEY, JSON.stringify([order, ...others].slice(0, 10)));
}

export async function placeOrder(draft: OrderDraft, details: CheckoutDetails, checkoutKey: string) {
  const { data } = await api.post<ApiEnvelope<{ order: { orderNumber: string }; trackingToken: string }>>(
    "/orders",
    { ...details, items: draft.items },
    { headers: { "x-guest-id": getGuestId(), "idempotency-key": checkoutKey } },
  );

  const saved: SavedOrder = {
    orderNumber: data.data.order.orderNumber,
    trackingToken: data.data.trackingToken,
    orderType: details.orderType,
    home: details.deliveryAddress?.location,
    placedAt: new Date().toISOString(),
  };
  saveOrder(saved);
  return saved;
}

export async function getTracking(trackingToken: string, signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<TrackingOrder>>("/orders/track", {
    headers: { "x-order-tracking-token": trackingToken },
    signal,
  });
  return data.data;
}

export async function getStaffOrders(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<StaffOrder[]>>("/orders", { params: { limit: 100 }, signal });
  return data.data;
}

export async function setOrderStatus(orderId: string, status: OrderStatus) {
  const { data } = await api.patch<ApiEnvelope<StaffOrder>>(`/orders/${orderId}/status`, { status });
  return data.data;
}

export async function getRiderLists(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<RiderLists>>("/orders/deliveries", { signal });
  return data.data;
}

export async function pickUpOrder(orderId: string) {
  const { data } = await api.patch<ApiEnvelope<StaffOrder>>(`/orders/${orderId}/pick-up`);
  return data.data;
}

export async function deliverOrder(orderId: string) {
  const { data } = await api.patch<ApiEnvelope<StaffOrder>>(`/orders/${orderId}/deliver`);
  return data.data;
}
