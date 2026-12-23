import assert from "node:assert/strict";
import { test } from "node:test";

import { PASSWORD_PATTERN } from "../src/lib/password.ts";

const fits = (password: string) => new RegExp(`^(?:${PASSWORD_PATTERN})$`, "v").test(password);

test("a new password needs a capital, a small letter, a number and a special character", () => {
  assert.equal(fits("Lake.side7"), true);
  assert.equal(fits("Lak.e7x"), false);
  assert.equal(fits("lake.side7"), false);
  assert.equal(fits("LAKE.SIDE7"), false);
  assert.equal(fits("Lake.side"), false);
  assert.equal(fits("Lakeside7"), false);
  assert.equal(fits("Lake side7"), false);
});

test("any special character counts", () => {
  for (const symbol of "!@#$%^&*()-_=+[]{};:'\",.<>/?|~`\\") {
    assert.equal(fits(`Lakeside7${symbol}`), true, symbol);
  }
});
