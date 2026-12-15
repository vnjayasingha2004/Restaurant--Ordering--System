// Ownership: Member 1 (project owner) — UI/UX.
//
// The basket provider. Lives above the router so the basket survives page
// changes, and in localStorage so it survives a reload. State logic: cart.ts.
import { useEffect, useMemo, useReducer, useState, type ReactNode } from "react";

import { CartContext, readStored, reducer, STORAGE_KEY, type CartContextValue } from "./cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(reducer, undefined, readStored);
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Private mode or full storage: the basket still works for this visit.
    }
  }, [lines]);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const estimate = lines.reduce((sum, line) => sum + line.unitEstimate * line.quantity, 0);
    return {
      lines,
      count,
      estimate,
      add: (line) => dispatch({ type: "add", line }),
      setQuantity: (key, quantity) => dispatch({ type: "quantity", key, quantity }),
      remove: (key) => dispatch({ type: "remove", key }),
      clear: () => dispatch({ type: "clear" }),
      toOrderDraft: () => ({
        items: lines.map((line) => ({ menuItemId: line.itemId, optionIds: line.optionIds, quantity: line.quantity })),
      }),
      isOpen,
      setOpen,
    };
  }, [lines, isOpen]);

  return <CartContext value={value}>{children}</CartContext>;
}
