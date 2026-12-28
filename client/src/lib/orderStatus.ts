// Ownership: Member 1 (project owner) — UI/UX.
import type { OrderStatus, OrderType, StaffOrder, TrackingOrder } from "../types/order";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Not paid yet",
  pending: "Received",
  accepted: "Accepted",
  preparing: "Cooking",
  ready_for_pickup: "Packed",
  ready_for_collection: "Ready to collect",
  out_for_delivery: "On the way",
  delivered: "Delivered",
  collected: "Collected",
  ready: "Ready",
  served: "Served",
  rejected: "Not accepted",
  cancelled: "Cancelled",
};

export const STATUS_HEADLINE: Record<OrderStatus, string> = {
  awaiting_payment: "One step left: your payment",
  pending: "We have your order",
  accepted: "The kitchen has it",
  preparing: "Being cooked now",
  ready_for_pickup: "Packed and waiting for the rider",
  ready_for_collection: "Ready to collect",
  out_for_delivery: "On its way to you",
  delivered: "Enjoy your meal",
  collected: "Enjoy your meal",
  ready: "Ready",
  served: "Enjoy your meal",
  rejected: "We couldn't take this one",
  cancelled: "This order was cancelled",
};

export const STATUS_DETAIL: Record<OrderStatus, string> = {
  awaiting_payment: "We keep this order for 20 minutes.",
  pending: "We'll confirm it in a minute or two.",
  accepted: "Your dishes are next in line.",
  preparing: "Everything is cooked to order, so it takes a little while.",
  ready_for_pickup: "Your food is ready. A rider is about to pick it up.",
  ready_for_collection: "Come to the counter by the door and give your order number.",
  out_for_delivery: "Your rider has left the kitchen. Follow them on the map.",
  delivered: "Thank you for ordering with us.",
  collected: "Thank you for ordering with us.",
  ready: "Your server is bringing it over.",
  served: "Thank you for eating with us.",
  rejected: "Nothing has been charged. Sorry about this. Please try again a little later, or call us.",
  cancelled: "Nothing has been charged. If this is a surprise, give us a call.",
};

/** A stopped order that was already paid online doesn't say "Nothing has been charged". */
export function statusDetail(order: Pick<TrackingOrder, "status" | "paymentMethod" | "paymentStatus">): string {
  if (isStopped(order.status) && order.paymentMethod === "online") {
    if (order.paymentStatus === "paid") return "You already paid, so we'll refund the full amount to your card. Call us if you have a question.";
    if (order.paymentStatus === "refunded") return "Your payment has been refunded. Your bank can take a few days to show it.";
  }
  return STATUS_DETAIL[order.status];
}

type Refundable = Pick<StaffOrder, "status" | "paymentMethod" | "paymentStatus" | "extraPayments">;

/** Payments PayHere took that have to go back: the order was stopped, or it was paid more than once. */
export function paymentsToRefund(order: Refundable): number {
  const stopped = isStopped(order.status) && order.paymentMethod === "online" && order.paymentStatus === "paid" ? 1 : 0;
  const extra = (order.extraPayments ?? []).filter((payment) => !payment.refundedAt).length;
  return stopped + extra;
}

const STEPS: Record<OrderType, OrderStatus[]> = {
  delivery: ["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery", "delivered"],
  takeaway: ["pending", "accepted", "preparing", "ready_for_collection", "collected"],
  dine_in: ["pending", "accepted", "preparing", "ready", "served"],
};

export function stepsFor(orderType: OrderType): OrderStatus[] {
  return STEPS[orderType];
}

export function stepIndex(orderType: OrderType, status: OrderStatus): number {
  return STEPS[orderType].indexOf(status);
}

export const isClosed = (status: OrderStatus) =>
  ["delivered", "collected", "served", "rejected", "cancelled"].includes(status);

export const isStopped = (status: OrderStatus) => status === "rejected" || status === "cancelled";

export function clockTime(value: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(value))
    .replace(":", ".");
}

/** "28 Dec, 19.05" */
export function dayAndTime(value: string | Date): string {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short" }).format(new Date(value));
  return `${day}, ${clockTime(value)}`;
}

export function minutesAgo(value: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min ago`;
}

export const TYPE_LABEL: Record<OrderType, string> = {
  delivery: "Delivery",
  takeaway: "Collection",
  dine_in: "Dine in",
};

/** How long each step usually still needs, in seconds. */
const TIME_LEFT: Partial<Record<OrderStatus, number>> = {
  pending: 30 * 60,
  accepted: 25 * 60,
  preparing: 15 * 60,
  ready_for_pickup: 0,
  out_for_delivery: 0,
};

const HANDOVER = 5 * 60; // for the rider to take it

/** When the order should be ready (or arrive), counted from when its current step began. */
export function expectedAt(order: Pick<TrackingOrder, "status" | "orderType" | "statusHistory" | "createdAt">, travelSeconds = 0): Date | null {
  const left = TIME_LEFT[order.status];
  if (left === undefined) return null;
  const began = order.statusHistory.findLast((entry) => entry.status === order.status)?.changedAt ?? order.createdAt;
  const handover = order.orderType === "delivery" && order.status !== "out_for_delivery" ? HANDOVER : 0;
  return new Date(new Date(began).getTime() + (left + handover + travelSeconds) * 1000);
}
