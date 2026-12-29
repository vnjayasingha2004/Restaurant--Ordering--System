// Ownership: Member 1 (project owner) — UI/UX.
//
// Basket state: types, reducer, storage and the useCart() hook. The provider
// component is in CartProvider.tsx. Each line keeps a unit ESTIMATE for
// display; what goes to the server at checkout is only ids and quantities
// (toOrderDraft), and the server prices the order itself. While the basket has
// something in it, it is checked against the menu being served (lib/basketCheck.ts).
import { createContext, use } from "react";

import { estimateUnitPrice } from "../lib/price";
import type { MenuItem, ServicePeriod } from "../types/menu";

export interface CartLine {
  /** itemId + sorted option ids: the same dish with the same choices stacks. */
  key: string;
  itemId: string;
  name: string;
  imageUrl: string;
  optionIds: string[];
  optionNames: string[];
  unitEstimate: number;
  quantity: number;
  /** When the dish is cooked, so the basket can tell if it can be ordered now. */
  mealPeriod?: ServicePeriod;
}

/** The checkout payload. No prices: the server calculates them. */
export interface OrderDraft {
  items: { menuItemId: string; optionIds: string[]; quantity: number }[];
}

export type Action =
  | { type: "add"; line: CartLine }
  | { type: "quantity"; key: string; quantity: number }
  | { type: "remove"; key: string }
  | { type: "clear" };

export const STORAGE_KEY = "lakeside:cart";
export const MAX_QUANTITY = 20;

const clampQuantity = (quantity: number) => Math.max(0, Math.min(MAX_QUANTITY, Math.round(quantity)));

export function reducer(lines: CartLine[], action: Action): CartLine[] {
  switch (action.type) {
    case "add": {
      const existing = lines.find((line) => line.key === action.line.key);
      if (!existing) return [...lines, { ...action.line, quantity: clampQuantity(action.line.quantity) }];
      return lines.map((line) =>
        line.key === action.line.key ? { ...line, quantity: clampQuantity(line.quantity + action.line.quantity) } : line,
      );
    }
    case "quantity":
      return lines
        .map((line) => (line.key === action.key ? { ...line, quantity: clampQuantity(action.quantity) } : line))
        .filter((line) => line.quantity > 0);
    case "remove":
      return lines.filter((line) => line.key !== action.key);
    case "clear":
      return [];
  }
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.key === "string" &&
    typeof line.itemId === "string" &&
    typeof line.name === "string" &&
    typeof line.unitEstimate === "number" &&
    typeof line.quantity === "number" &&
    Array.isArray(line.optionIds) &&
    Array.isArray(line.optionNames)
  );
}

export function readStored(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isCartLine) : [];
  } catch {
    return [];
  }
}

export function makeCartLine(item: MenuItem, optionIds: string[], quantity: number): CartLine {
  const chosen = item.optionGroups.flatMap((group) => group.options).filter((option) => optionIds.includes(option.id));
  const ids = chosen.map((option) => option.id);
  return {
    key: [item.id, ...[...ids].sort()].join("|"),
    itemId: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    optionIds: ids,
    optionNames: chosen.map((option) => option.name),
    unitEstimate: estimateUnitPrice(item, ids),
    quantity,
    mealPeriod: item.mealPeriod,
  };
}

export interface CartContextValue {
  lines: CartLine[];
  count: number;
  /** Display only. */
  estimate: number;
  add: (line: CartLine) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  toOrderDraft: () => OrderDraft;
  /** Keys of lines that can't be ordered right now. */
  unavailable: ReadonlySet<string>;
  /** Keys of lines whose price moved since they were added. */
  repriced: ReadonlySet<string>;
  /** Check prices and sold-out dishes again. */
  refresh: () => Promise<void>;
  /** Said by screen readers after something is added. */
  announcement: string;
  /** The basket drawer. */
  isOpen: boolean;
  setOpen: (open: boolean) => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const cart = use(CartContext);
  if (!cart) throw new Error("useCart must be used inside <CartProvider>");
  return cart;
}

