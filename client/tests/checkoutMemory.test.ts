import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import {
  checkoutKeyFor,
  forgetCheckout,
  keepAfterOrder,
  keepDraft,
  recallCheckout,
  type CheckoutForm,
} from "../src/pages/checkout/checkoutMemory.ts";

function fakeStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

const form: CheckoutForm = {
  orderType: "delivery",
  customerName: "Amaya Perera",
  customerPhone: "077 123 4567",
  addressLine1: "12 Lake Road",
  city: "Colombo 02",
  deliveryInstructions: "",
  paymentMethod: "cash",
  notes: "No peanuts",
};

beforeEach(() => {
  Object.defineProperty(globalThis, "sessionStorage", { value: fakeStorage(), configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: fakeStorage(), configurable: true });
});

test("the same order keeps its key, a changed order gets a new one", () => {
  const first = checkoutKeyFor({ items: ["kottu"], name: "Amaya" });

  assert.equal(checkoutKeyFor({ items: ["kottu"], name: "Amaya" }), first);
  assert.notEqual(checkoutKeyFor({ items: ["kottu", "faluda"], name: "Amaya" }), first);
});

test("a new order after a finished one gets a new key", () => {
  const first = checkoutKeyFor({ items: ["kottu"] });
  keepAfterOrder({ form });

  assert.notEqual(checkoutKeyFor({ items: ["kottu"] }), first);
});

test("the address is remembered after an order, the note is not", () => {
  keepDraft({ form });
  assert.equal(recallCheckout()?.form.notes, "No peanuts");

  keepAfterOrder({ form, pin: { lat: 6.9, lng: 79.8 } });
  assert.equal(recallCheckout()?.form.addressLine1, "12 Lake Road");
  assert.equal(recallCheckout()?.form.notes, "");
  assert.equal(recallCheckout()?.pin?.lat, 6.9);
});

test("signing out forgets everything", () => {
  keepDraft({ form });
  keepAfterOrder({ form });
  forgetCheckout();

  assert.equal(recallCheckout(), null);
});
