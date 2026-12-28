// Ownership: Member 1 (project owner) — UI/UX.
//
// Orders: checkout, tracking, the staff board and the rider's list.
// The tracking token never leaves this device except in the tracking request.
import { api, type ApiEnvelope } from "./api";
import type { OrderDraft } from "../providers/cart";
import type {
  AccountOrder,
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

/** After signing out, the next person on this device shouldn't see them. */
export function forgetOrders() {
  localStorage.removeItem(ORDERS_KEY);
}

/** Orders made while signed in, from any device. */
export async function getMyOrders(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<AccountOrder[]>>("/orders/mine", { signal });
  return data.data;
}

export function fromAccount(order: AccountOrder): SavedOrder | undefined {
  if (!order.trackingToken) return undefined;
  const { deliveryAddress } = order;
  return {
    orderNumber: order.orderNumber,
    trackingToken: order.trackingToken,
    orderType: order.orderType,
    home: deliveryAddress?.location,
    address: deliveryAddress && `${deliveryAddress.addressLine1}, ${deliveryAddress.city}`,
    placedAt: order.createdAt,
  };
}

/** `expectedTotal` is what the guest saw. The server stops the order if its own total differs. */
export async function placeOrder(draft: OrderDraft, details: CheckoutDetails, checkoutKey: string, expectedTotal?: number) {
  const { data } = await api.post<ApiEnvelope<{ order: { orderNumber: string }; trackingToken: string }>>(
    "/orders",
    { ...details, items: draft.items, expectedTotal },
    { headers: { "x-guest-id": getGuestId(), "idempotency-key": checkoutKey } },
  );

  const saved: SavedOrder = {
    orderNumber: data.data.order.orderNumber,
    trackingToken: data.data.trackingToken,
    orderType: details.orderType,
    home: details.deliveryAddress?.location,
    address: details.deliveryAddress && `${details.deliveryAddress.addressLine1}, ${details.deliveryAddress.city}`,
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

export async function cancelOrder(trackingToken: string) {
  const { data } = await api.patch<ApiEnvelope<TrackingOrder>>("/orders/track/cancel", undefined, {
    headers: { "x-order-tracking-token": trackingToken },
  });
  return data.data;
}

export interface Charges {
  /** Whole rupees. */
  deliveryFee: number;
  onlinePayment: boolean;
}

export async function getCharges(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<Charges>>("/orders/charges", { signal });
  return data.data;
}

const OPEN_STATUSES = "pending,accepted,preparing,ready_for_collection,ready_for_pickup,ready,out_for_delivery";
const DONE_STATUSES = "delivered,collected,served,rejected,cancelled";

export async function getStaffOrders(signal?: AbortSignal) {
  const [open, done, refunds] = await Promise.all([
    api.get<ApiEnvelope<StaffOrder[]>>("/orders", { params: { status: OPEN_STATUSES, limit: 100 }, signal }),
    api.get<ApiEnvelope<StaffOrder[]>>("/orders", { params: { status: DONE_STATUSES, limit: 20 }, signal }),
    api.get<ApiEnvelope<StaffOrder[]>>("/orders", { params: { refund: "due", limit: 100 }, signal }),
  ]);
  const finished = done.data.data;
  const older = refunds.data.data.filter((order) => !finished.some((other) => other._id === order._id));
  return [...open.data.data, ...finished, ...older];
}

export async function setOrderStatus(orderId: string, status: OrderStatus, note?: string) {
  const { data } = await api.patch<ApiEnvelope<StaffOrder>>(`/orders/${orderId}/status`, { status, note });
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

export async function handBackOrder(orderId: string) {
  await api.patch(`/orders/${orderId}/hand-back`);
}
