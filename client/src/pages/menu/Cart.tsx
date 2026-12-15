// Ownership: Member 1 (project owner) — UI/UX.
//
// The basket on the menu page.
//   CartBar     a slim bar that rises from the bottom once something is in the
//               basket; the count settles with a small bump on every add.
//   CartDrawer  the basket itself (native modal <dialog>, slides in from the
//               right): lines, quantities, an ESTIMATED total and checkout.
//               Checkout needs a signed-in customer; until sign-in exists it
//               shows the "Sign in required" state (see services/session.ts).
import { useCallback, useLayoutEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";

import { BasketIcon, CloseIcon } from "../../components/ui/icons";
import { EASE, gsap, useGSAP } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import { formatLkr } from "../../lib/price";
import { useCart, type CartLine } from "../../providers/cart";
import type { MealPeriod } from "../../types/menu";
import { signInHref, useSession } from "../../services/session";
import { QuantityStepper } from "./QuantityStepper";
import { useModal } from "./useModal";

const dishes = (count: number) => `${count} ${count === 1 ? "dish" : "dishes"}`;

export function CartBar() {
  const { count, estimate, setOpen } = useCart();
  const countRef = useRef<HTMLSpanElement>(null);
  const previous = useRef(count);
  // Stays up under the open drawer, so closing it can hand focus back here.
  const visible = count > 0;

  useGSAP(
    () => {
      const grew = count > previous.current;
      previous.current = count;
      if (!grew || matchesMedia(MEDIA.reducedMotion)) return;
      gsap.fromTo(countRef.current, { scale: 1.3 }, { scale: 1, duration: 0.4, ease: EASE.out });
    },
    { dependencies: [count] },
  );

  return (
    <div className="cart-bar" data-visible={visible ? "true" : undefined} inert={!visible}>
      <button type="button" className="cart-bar__button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span ref={countRef} className="cart-bar__count numerals" aria-hidden="true">
          {count}
        </span>
        <span className="cart-bar__label">
          Your order<span className="visually-hidden">, {dishes(count)}</span>
        </span>
        <span className="cart-bar__total numerals">
          {formatLkr(estimate)}
          <span className="cart-bar__estimate"> est.</span>
        </span>
      </button>
    </div>
  );
}

function Line({ line, served }: { line: CartLine; served: boolean }) {
  const { setQuantity, remove } = useCart();
  return (
    <li className="basket-line" data-unserved={served ? undefined : "true"}>
      <div className="basket-line__text">
        <p className="basket-line__name">{line.name}</p>
        {line.optionNames.length > 0 && <p className="basket-line__options">{line.optionNames.join(", ")}</p>}
        {!served && <p className="basket-line__warning">Can’t be ordered right now. Remove it to check out.</p>}
      </div>
      <p className="basket-line__price numerals">{formatLkr(line.unitEstimate * line.quantity)}</p>
      <div className="basket-line__controls">
        <QuantityStepper
          value={line.quantity}
          onChange={(quantity) => setQuantity(line.key, quantity)}
          label={`Quantity of ${line.name}`}
        />
        <button type="button" className="basket-line__remove link-draw" onClick={() => remove(line.key)}>
          Remove<span className="visually-hidden"> {line.name}</span>
        </button>
      </div>
    </li>
  );
}

function Checkout({ blocked, onCheckout }: { blocked: boolean; onCheckout: () => void }) {
  const session = useSession();

  if (session.status === "loading") {
    return (
      <button type="button" className="button basket__checkout" disabled>
        Checkout
      </button>
    );
  }

  if (session.status === "signed-out") {
    return (
      <div className="basket__gate" role="note" aria-labelledby="basket-gate-title">
        <h3 id="basket-gate-title" className="basket__gate-title">
          Sign in required
        </h3>
        <p className="basket__gate-text">
          We need an account to send your order updates. Your basket stays on this device while you sign in.
        </p>
        <Link className="button basket__checkout" to={signInHref("/menu")}>
          Sign in to order
        </Link>
      </div>
    );
  }

  return (
    <button type="button" className="button basket__checkout" disabled={blocked} onClick={onCheckout}>
      Continue to checkout
    </button>
  );
}

type DrawerProps = {
  /** The server's activePeriod. */
  activePeriod: MealPeriod | null;
  /** Dishes the latest menu marked sold out. */
  soldOutIds: ReadonlySet<string>;
};

function Drawer({ activePeriod, soldOutIds }: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closingRef = useRef(false);
  const navigate = useNavigate();
  const { lines, count, estimate, setOpen, toOrderDraft } = useCart();

  useModal(dialogRef);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      if (matchesMedia(MEDIA.reducedMotion)) {
        gsap.from(".basket", { opacity: 0, duration: 0.2, ease: "none" });
        return;
      }
      gsap.from(".basket", { xPercent: 100, duration: 0.5, ease: EASE.inOut });
      gsap.from(".basket__body > *", { x: 24, opacity: 0, duration: 0.45, stagger: 0.04, delay: 0.18 });
    }, dialogRef);
    return () => ctx.revert();
  }, []);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    closingRef.current = true;
    dialog.dataset.closing = "true";
    const reduce = matchesMedia(MEDIA.reducedMotion);
    gsap.to(dialog.querySelector(".basket"), {
      ...(reduce ? { opacity: 0 } : { xPercent: 100 }),
      duration: reduce ? 0.15 : 0.3,
      ease: EASE.inOut,
      onComplete: () => {
        dialog.close();
        setOpen(false);
      },
    });
  }, [setOpen]);

  const isServed = (line: CartLine) =>
    !soldOutIds.has(line.itemId) &&
    (line.mealPeriod === undefined || line.mealPeriod === "all_day" || line.mealPeriod === activePeriod);
  const unserved = lines.some((line) => !isServed(line));

  const checkout = () => {
    // TODO(checkout phase): the checkout page takes this draft (ids and
    // quantities only) and the server returns the real price.
    navigate("/checkout", { state: { order: toOrderDraft() } });
  };

  return (
    <dialog
      ref={dialogRef}
      className="basket-dialog"
      aria-labelledby="basket-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="basket">
        <div className="basket__head">
          <h2 id="basket-title" className="basket__title">
            Your order
          </h2>
          <button type="button" className="basket__close" onClick={close} aria-label="Close your order">
            <CloseIcon />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="basket__body basket__body--empty">
            <BasketIcon className="basket__empty-icon" />
            <p>Nothing here yet.</p>
            <button type="button" className="button button--ghost" onClick={close}>
              Back to the menu
            </button>
          </div>
        ) : (
          <div className="basket__body" data-lenis-prevent>
            <ul className="basket__lines" role="list">
              {lines.map((line) => (
                <Line key={line.key} line={line} served={isServed(line)} />
              ))}
            </ul>
            <div className="basket__summary">
              <p className="basket__total">
                <span>Estimated total, {dishes(count)}</span>
                <span className="numerals">{formatLkr(estimate)}</span>
              </p>
              <p className="basket__note">
                An estimate. We confirm the final price, with any delivery charge, at checkout.
              </p>
              <Checkout blocked={unserved} onCheckout={checkout} />
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

/** Mounted only while open, so it always enters and leaves with its animation. */
export function CartDrawer(props: DrawerProps) {
  const { isOpen } = useCart();
  return isOpen ? <Drawer {...props} /> : null;
}
