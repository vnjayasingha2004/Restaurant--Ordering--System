// Ownership: Member 1 (project owner) — UI/UX.
//
// What the checkout remembers. While you fill it in, everything stays for this
// visit (sessionStorage). After an order, your name, phone and address stay on
// this device for next time (localStorage) until you sign out.
import type { LatLng, PaymentMethod } from "../../types/order";

export type CheckoutForm = {
  orderType: "delivery" | "takeaway";
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  addressLine1: string;
  city: string;
  deliveryInstructions: string;
  paymentMethod: PaymentMethod;
  notes: string;
};

export type CheckoutMemory = { form: CheckoutForm; pin?: LatLng };

const DRAFT_KEY = "lakeside:checkout-draft";
const LAST_KEY = "lakeside:checkout-last";
const SENT_KEY = "lakeside:checkout-sent";

function read<T>(storage: Storage, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the form still works.
  }
}

export const recallCheckout = () =>
  read<CheckoutMemory>(sessionStorage, DRAFT_KEY) ?? read<CheckoutMemory>(localStorage, LAST_KEY);

export const keepDraft = (memory: CheckoutMemory) => write(sessionStorage, DRAFT_KEY, memory);

export function keepAfterOrder({ form, pin }: CheckoutMemory) {
  write(localStorage, LAST_KEY, { form: { ...form, notes: "" }, pin });
  sessionStorage.removeItem(DRAFT_KEY);
  sessionStorage.removeItem(SENT_KEY);
}

export function forgetCheckout() {
  localStorage.removeItem(LAST_KEY);
  sessionStorage.removeItem(DRAFT_KEY);
  sessionStorage.removeItem(SENT_KEY);
}

/**
 * The same order keeps the same key, also after a reload, so sending it again
 * never makes a second one. A changed order gets a new key.
 */
export function checkoutKeyFor(order: unknown): string {
  const content = JSON.stringify(order);
  const sent = read<{ content: string; key: string }>(sessionStorage, SENT_KEY);
  if (sent?.content === content) return sent.key;
  const key = `checkout-${crypto.randomUUID()}`;
  write(sessionStorage, SENT_KEY, { content, key });
  return key;
}
