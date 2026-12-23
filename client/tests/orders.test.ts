import assert from "node:assert/strict";
import { test } from "node:test";

import { expectedAt, isClosed, stepIndex, stepsFor } from "../src/lib/orderStatus.ts";
import { formatLkr } from "../src/lib/price.ts";

const began = "2026-12-20T13:00:00.000Z";

const order = (status: "pending" | "preparing" | "out_for_delivery" | "delivered", orderType: "delivery" | "takeaway") => ({
  status,
  orderType,
  createdAt: began,
  statusHistory: [{ status, changedAt: began }],
});

const minutesAfter = (at: Date | null) => at && (at.getTime() - new Date(began).getTime()) / 60000;

test("prices are written the house way", () => {
  assert.equal(formatLkr(1250), "Rs. 1,250");
  assert.equal(formatLkr(0), "Rs. 0");
});

test("the expected time is counted from the step, not from now", () => {
  assert.equal(minutesAfter(expectedAt(order("pending", "takeaway"))), 30);
  assert.equal(minutesAfter(expectedAt(order("preparing", "takeaway"))), 15);
});

test("a delivery adds the hand-over and the ride", () => {
  assert.equal(minutesAfter(expectedAt(order("preparing", "delivery"), 600)), 30);
  assert.equal(minutesAfter(expectedAt(order("out_for_delivery", "delivery"), 600)), 10);
});

test("a finished order has no expected time", () => {
  assert.equal(expectedAt(order("delivered", "delivery")), null);
  assert.equal(isClosed("delivered"), true);
});

test("each kind of order has its own steps", () => {
  assert.ok(stepsFor("delivery").includes("out_for_delivery"));
  assert.ok(!stepsFor("takeaway").includes("out_for_delivery"));
  assert.equal(stepIndex("takeaway", "collected"), 4);
});
