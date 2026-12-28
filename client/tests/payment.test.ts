import assert from "node:assert/strict";
import { test } from "node:test";

import { expectedAt, paymentsToRefund, statusDetail } from "../src/lib/orderStatus.ts";

test("a stopped order says what happens to money that was paid online", () => {
  assert.match(statusDetail({ status: "cancelled", paymentMethod: "cash", paymentStatus: "pending" }), /Nothing has been charged/);
  assert.match(statusDetail({ status: "cancelled", paymentMethod: "online", paymentStatus: "pending" }), /Nothing has been charged/);
  assert.match(statusDetail({ status: "rejected", paymentMethod: "online", paymentStatus: "paid" }), /we'll refund/);
  assert.match(statusDetail({ status: "rejected", paymentMethod: "online", paymentStatus: "refunded" }), /has been refunded/);
});

test("only a stopped order that was paid online needs a refund", () => {
  assert.equal(paymentsToRefund({ status: "cancelled", paymentMethod: "online", paymentStatus: "paid" }), 1);
  assert.equal(paymentsToRefund({ status: "preparing", paymentMethod: "online", paymentStatus: "paid" }), 0);
  assert.equal(paymentsToRefund({ status: "cancelled", paymentMethod: "online", paymentStatus: "pending" }), 0);
});

test("an unpaid order has no expected time yet", () => {
  assert.equal(expectedAt({ status: "awaiting_payment", orderType: "takeaway", statusHistory: [], createdAt: "2026-12-20T13:00:00.000Z" }), null);
});
