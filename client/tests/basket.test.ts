import assert from "node:assert/strict";
import { test } from "node:test";

import { checkBasket } from "../src/lib/basketCheck.ts";
import { fillAddress, isOnStreet } from "../src/lib/fillAddress.ts";
import { isMissingFile } from "../src/lib/missingFile.ts";
import { clockTime, dayAndTime, paymentsToRefund } from "../src/lib/orderStatus.ts";
import type { CartLine } from "../src/providers/cart.ts";
import type { MenuItem, MenuResponse } from "../src/types/menu.ts";

const line = (itemId: string, unitEstimate: number, optionIds: string[] = []): CartLine => ({
  key: [itemId, ...optionIds].join("|"),
  itemId,
  name: itemId,
  imageUrl: "",
  optionIds,
  optionNames: [],
  unitEstimate,
  quantity: 1,
});

const dish = (id: string, price: number, changes: Partial<MenuItem> = {}) =>
  ({ id, name: id, price, isSoldOut: false, mealPeriod: "dinner", optionGroups: [], ...changes }) as unknown as MenuItem;

const menu = (items: MenuItem[], activePeriod: MenuResponse["activePeriod"] = "dinner"): MenuResponse => ({
  timezone: "Asia/Colombo",
  activePeriod,
  nextPeriod: null,
  period: "dinner",
  categories: [{ id: "all", name: "All", items }],
});

test("the basket takes today's price and says which one moved", () => {
  const result = checkBasket([line("kottu", 1200), line("hoppers", 600)], menu([dish("kottu", 1350), dish("hoppers", 600)]));
  assert.deepEqual(result.lines.map((item) => item.unitEstimate), [1350, 600]);
  assert.deepEqual([...result.repriced], ["kottu"]);
  assert.equal(result.unavailable.size, 0);
});

test("the basket marks what can't be ordered now", () => {
  const lines = [line("sold-out", 500), line("removed", 500), line("lunch", 500), line("tea", 300)];
  const result = checkBasket(
    lines,
    menu([
      dish("sold-out", 500, { isSoldOut: true }),
      dish("lunch", 500, { mealPeriod: "lunch" }),
      dish("tea", 300, { mealPeriod: "all_day" }),
    ]),
  );
  assert.deepEqual([...result.unavailable], ["sold-out", "removed", "lunch"]);
});

test("an extra that ran out blocks the dish, and extras count in the price", () => {
  const withEgg = (isAvailable: boolean) =>
    dish("kottu", 1000, {
      optionGroups: [
        { id: "extras", name: "Extras", minSelect: 0, maxSelect: 1, options: [{ id: "egg", name: "Egg", priceDelta: 150, isAvailable }] },
      ],
    });
  assert.equal(checkBasket([line("kottu", 1100, ["egg"])], menu([withEgg(true)])).lines[0].unitEstimate, 1150);
  assert.equal(checkBasket([line("kottu", 1150, ["egg"])], menu([withEgg(false)])).unavailable.size, 1);
});

test("without a menu the basket stays as it is", () => {
  const lines = [line("kottu", 1200)];
  assert.equal(checkBasket(lines, null).lines, lines);
});

test("the pin never replaces a typed address", () => {
  const nothing = { addressLine1: "", city: "" };
  const galle = { street: "Galle Road", area: "Kollupitiya" };
  const duplication = { street: "Duplication Road", area: "Bambalapitiya" };

  const first = fillAddress(nothing, nothing, galle);
  assert.deepEqual(first, { addressLine1: "Galle Road", city: "Kollupitiya" });

  // Only what we filled in ourselves follows the pin.
  const moved = fillAddress(first, { addressLine1: "Galle Road", city: "Kollupitiya" }, duplication);
  assert.equal(moved.addressLine1, "Duplication Road");

  const typed = { addressLine1: "42/1 Galle Road", city: "Kollupitiya" };
  assert.deepEqual(fillAddress(typed, first, galle), typed);
  assert.equal(fillAddress(typed, first, duplication).addressLine1, "42/1 Galle Road");
});

test("notices when the pin is on another street, whatever the house number", () => {
  assert.equal(isOnStreet("7 Galle Road", "9 Galle Road"), true);
  assert.equal(isOnStreet("42/1 galle road, 2nd floor", "Galle Road"), true);
  assert.equal(isOnStreet("7 Galle Road", "Duplication Road"), false);
  assert.equal(isOnStreet("7 Galle Road", ""), true);
});

test("a second payment needs a refund even when the order goes on", () => {
  const paid = { status: "preparing", paymentMethod: "online", paymentStatus: "paid" } as const;
  const extra = { paymentId: "2", refundedAt: null };
  assert.equal(paymentsToRefund(paid), 0);
  assert.equal(paymentsToRefund({ ...paid, extraPayments: [extra] }), 1);
  assert.equal(paymentsToRefund({ ...paid, extraPayments: [{ ...extra, refundedAt: "2026-12-28" }] }), 0);
  assert.equal(paymentsToRefund({ ...paid, status: "cancelled", extraPayments: [extra] }), 2);
});

test("times are written the same way everywhere", () => {
  assert.equal(clockTime("2026-12-28T17:00:00.000Z"), "22.30");
  assert.equal(clockTime("2026-12-28T03:05:00.000Z"), "08.35");
  assert.equal(clockTime("2026-12-28T18:35:00.000Z"), "00.05");
  assert.equal(dayAndTime("2026-12-28T17:00:00.000Z"), "28 Dec, 22.30");
});

test("knows a page file that failed to download", () => {
  assert.equal(isMissingFile(new TypeError("Failed to fetch dynamically imported module: /assets/MenuPage.js")), true);
  assert.equal(isMissingFile(new TypeError("Importing a module script failed.")), true);
  assert.equal(isMissingFile(new Error("x is not a function")), false);
});
