import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultRequest, durationsFor, fitDuration, requestFromSearch } from "../src/pages/reserve/booking.ts";

const noon = new Date("2027-01-04T12:00:00+05:30");

test("only offers stays that end before closing", () => {
  assert.deepEqual(durationsFor("22:30"), [60]);
  assert.deepEqual(durationsFor("22:00"), [60, 90]);
  assert.deepEqual(durationsFor("20:00"), [60, 90, 120, 180]);
  assert.deepEqual(durationsFor("19:30"), [60, 90, 120, 180, 240]);
});

test("shortens a stay that would run past closing", () => {
  assert.equal(fitDuration("22:30", 90), 60);
  assert.equal(fitDuration("20:00", 240), 180);
  assert.equal(fitDuration("19:00", 90), 90);
});

test("an old link with a stay that is too long still opens", () => {
  const link = new URLSearchParams("date=2027-01-05&time=22:30&guests=2&for=240");
  assert.deepEqual(requestFromSearch(link, noon), { date: "2027-01-05", time: "22:30", guestCount: 2, durationMinutes: 60 });
});

test("the first suggestion fits when only the last seating is left", () => {
  const late = defaultRequest(new Date("2027-01-04T21:50:00+05:30"));
  assert.equal(late.time, "22:30");
  assert.equal(late.durationMinutes, 60);
});
