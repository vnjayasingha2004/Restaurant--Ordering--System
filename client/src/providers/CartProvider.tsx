// Ownership: Member 1 (project owner) — UI/UX.
//
// The basket provider. Lives above the router so the basket survives page
// changes, and in localStorage so it survives a reload. State logic: cart.ts.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";

import { checkBasket } from "../lib/basketCheck";
import { getMenu } from "../services/menuService";
import type { MenuResponse } from "../types/menu";
import { CartContext, readStored, reducer, STORAGE_KEY, type CartContextValue } from "./cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [stored, dispatch] = useReducer(reducer, undefined, readStored);
  const [isOpen, setOpen] = useState(false);
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const request = useRef<AbortController | null>(null);
  const hasLines = stored.length > 0;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Private mode or full storage: the basket still works for this visit.
    }
  }, [stored]);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    // No answer: keep the prices we have. The server checks the total again at checkout.
    const fresh = await getMenu({ signal: controller.signal, pageUrl: window.location.href }).catch(() => null);
    if (fresh && !controller.signal.aborted) setMenu(fresh);
  }, []);

  useEffect(() => {
    if (!hasLines) return;
    let stop = () => {};
    let left = false;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    onVisible();
    document.addEventListener("visibilitychange", onVisible);
    void import("../services/liveUpdates").then(({ onMenuChanged }) => {
      if (!left) stop = onMenuChanged(refresh);
    });
    return () => {
      left = true;
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hasLines, refresh]);

  const value = useMemo<CartContextValue>(() => {
    const { lines, unavailable, repriced } = checkBasket(stored, menu);
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const estimate = lines.reduce((sum, line) => sum + line.unitEstimate * line.quantity, 0);
    return {
      lines,
      count,
      estimate,
      add: (line) => {
        dispatch({ type: "add", line });
        const total = count + line.quantity;
        setAnnouncement(`${line.name} added. ${total} ${total === 1 ? "dish" : "dishes"} in your order.`);
      },
      setQuantity: (key, quantity) => dispatch({ type: "quantity", key, quantity }),
      remove: (key) => dispatch({ type: "remove", key }),
      clear: () => dispatch({ type: "clear" }),
      toOrderDraft: () => ({
        items: lines.map((line) => ({ menuItemId: line.itemId, optionIds: line.optionIds, quantity: line.quantity })),
      }),
      unavailable,
      repriced,
      refresh,
      announcement,
      isOpen,
      setOpen,
    };
  }, [stored, menu, refresh, announcement, isOpen]);

  return <CartContext value={value}>{children}</CartContext>;
}
