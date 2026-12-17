// Ownership: Member 1 (project owner) — UI/UX.
import type { OrderStatus, OrderType } from "../types/order";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Received",
  accepted: "Accepted",
  preparing: "Cooking",
  ready_for_pickup: "Ready to collect",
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
  pending: "We have your order",
  accepted: "The kitchen has it",
  preparing: "Being cooked now",
  ready_for_pickup: "Ready to collect",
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
  pending: "We'll confirm it in a minute or two.",
  accepted: "Your dishes are next in line.",
  preparing: "Everything is cooked to order, so it takes a little while.",
  ready_for_pickup: "Come to the counter by the door and give your order number.",
  ready_for_collection: "Come to the counter by the door and give your order number.",
  out_for_delivery: "Your rider has left the kitchen. Follow them on the map.",
  delivered: "Thank you for ordering with us.",
  collected: "Thank you for ordering with us.",
  ready: "Your server is bringing it over.",
  served: "Thank you for eating with us.",
  rejected: "Nothing has been charged. The kitchen may be too busy right now, so please try again a little later.",
  cancelled: "Nothing has been charged. Ask us at the counter if this is a surprise.",
};

const STEPS: Record<OrderType, OrderStatus[]> = {
  delivery: ["pending", "accepted", "preparing", "out_for_delivery", "delivered"],
  takeaway: ["pending", "accepted", "preparing", "ready_for_collection", "collected"],
  dine_in: ["pending", "accepted", "preparing", "ready", "served"],
};

export function stepsFor(orderType: OrderType): OrderStatus[] {
  return STEPS[orderType];
}

export function stepIndex(orderType: OrderType, status: OrderStatus): number {
  if (status === "ready_for_pickup") return 3;
  return STEPS[orderType].indexOf(status);
}

export const isClosed = (status: OrderStatus) =>
  ["delivered", "collected", "served", "rejected", "cancelled"].includes(status);

export const isStopped = (status: OrderStatus) => status === "rejected" || status === "cancelled";

export function clockTime(value: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(value))
    .replace(":", ".");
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
