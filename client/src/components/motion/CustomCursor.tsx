// Ownership: Member 1 (project owner) — UI/UX.
//
// Dot + ring cursor. States come from the element under the pointer:
//   data-cursor="view" | "drag"  → enlarged ring with a label
//   links, buttons, labels        → "link"
//   text fields                   → custom cursor hides, native text caret shows
// Only mounts with a fine pointer and no reduced-motion preference. The native
// cursor is hidden only while the mouse is in use: any key press brings it back
// and hides the custom one, so keyboard users never lose the real cursor.
//
// Modal <dialog>s (dish detail, basket) are drawn in the browser's top layer,
// above any z-index. So the cursor lives in the top layer too, as a manual
// popover, and is lifted back above each dialog as it opens.
import { useRef, useState } from "react";

import { gsap, useGSAP } from "../../lib/gsap";
import { useHasFinePointer, usePrefersReducedMotion } from "../../lib/media";
import "./CustomCursor.css";

export type CursorState = "default" | "link" | "view" | "drag" | "text";

const LABELS: Partial<Record<CursorState, string>> = { view: "View", drag: "Drag" };
const ACTIVE_CLASS = "has-custom-cursor";

function resolveState(target: EventTarget | null): CursorState {
  if (!(target instanceof Element)) return "default";
  const explicit = target.closest("[data-cursor]")?.getAttribute("data-cursor");
  if (explicit === "view" || explicit === "drag" || explicit === "link" || explicit === "default") return explicit;
  if (target.closest("input, textarea, select, [contenteditable='true']")) return "text";
  if (target.closest("a[href], button, [role='button'], label, summary")) return "link";
  return "default";
}

function resolveSurface(target: EventTarget | null): "light" | "dark" {
  if (!(target instanceof Element)) return "light";
  return target.closest("[data-surface]")?.getAttribute("data-surface") === "dark" ? "dark" : "light";
}

function CursorImpl() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CursorState>("default");
  const [visible, setVisible] = useState(false);
  const [surface, setSurface] = useState<"light" | "dark">("light");

  useGSAP(
    () => {
      const root = rootRef.current;
      const dot = root?.querySelector(".cursor__dot");
      const ring = root?.querySelector(".cursor__ring");
      if (!root || !dot || !ring) return;

      const dotX = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power3.out" });
      const dotY = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power3.out" });
      const ringX = gsap.quickTo(ring, "x", { duration: 0.5, ease: "power3.out" });
      const ringY = gsap.quickTo(ring, "y", { duration: 0.5, ease: "power3.out" });
      const html = document.documentElement;

      const onMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        dotX(event.clientX);
        dotY(event.clientY);
        ringX(event.clientX);
        ringY(event.clientY);
        html.classList.add(ACTIVE_CLASS);
        setVisible(true);
      };
      const onOver = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        setState(resolveState(event.target));
        setSurface(resolveSurface(event.target));
      };
      const hide = () => {
        html.classList.remove(ACTIVE_CLASS);
        setVisible(false);
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) hide();
      };
      const onLeaveWindow = (event: PointerEvent) => {
        if (!event.relatedTarget) setVisible(false);
      };

      // Into the top layer, and back on top whenever a dialog opens after it.
      const raise = () => {
        if (!root.isConnected) return;
        if (root.matches(":popover-open")) root.hidePopover();
        root.showPopover();
      };
      raise();
      const dialogs = new MutationObserver((records) => {
        if (records.some((record) => record.target instanceof HTMLDialogElement && record.target.open)) raise();
      });
      dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerover", onOver, { passive: true });
      document.addEventListener("pointerout", onLeaveWindow, { passive: true });
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("blur", hide);
      return () => {
        dialogs.disconnect();
        if (root.matches(":popover-open")) root.hidePopover();
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerover", onOver);
        document.removeEventListener("pointerout", onLeaveWindow);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("blur", hide);
        html.classList.remove(ACTIVE_CLASS);
      };
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      className="cursor"
      popover="manual"
      data-state={state}
      data-surface={surface}
      data-visible={visible && state !== "text"}
      aria-hidden="true"
    >
      <div className="cursor__ring">
        <span className="cursor__ring-shape" />
        <span className="cursor__label">{LABELS[state] ?? ""}</span>
      </div>
      <div className="cursor__dot">
        <span className="cursor__dot-shape" />
      </div>
    </div>
  );
}

export function CustomCursor() {
  const finePointer = useHasFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  return finePointer && !reducedMotion ? <CursorImpl /> : null;
}
