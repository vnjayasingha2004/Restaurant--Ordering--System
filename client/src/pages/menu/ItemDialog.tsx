// Ownership: Member 1 (project owner) — UI/UX.
//
// Dish detail, in a native modal <dialog>. The card's photograph flies into
// place (GSAP Flip, transforms only: card and dialog photos share one aspect
// ratio at every width, so nothing stretches), the panel's ground fades in
// behind it and the text follows. Closing is quicker and simpler: the panel
// drops away and fades.
//
// Options respect each group's min/max: one-choice groups are radios, others
// are checkboxes that lock once the maximum is reached. The price on the button
// is an ESTIMATE; the server prices the order at checkout.
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { CloseIcon } from "../../components/ui/icons";
import { hasTallPhoto } from "../../data/menuPhotos";
import { EASE, Flip, gsap } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import { estimateUnitPrice, formatLkr } from "../../lib/price";
import { makeCartLine, useCart } from "../../providers/cart";
import { SERVICE_HOURS } from "../../services/menuService";
import { canOrderNow, type MealPeriod, type MenuItem, type MenuOptionGroup } from "../../types/menu";
import { DishMarks } from "./DishMarks";
import { allergenList, optionRule } from "./format";
import { flipId } from "./menuLoader";
import { QuantityStepper } from "./QuantityStepper";
import { useModal } from "./useModal";

type Choices = Record<string, string[]>;

/** Required groups start with their first available option(s) chosen. */
function initialChoices(item: MenuItem): Choices {
  return Object.fromEntries(
    item.optionGroups.map((group) => [
      group.id,
      group.options
        .filter((option) => option.isAvailable)
        .slice(0, group.minSelect)
        .map((option) => option.id),
    ]),
  );
}

const isSingle = (group: MenuOptionGroup) => group.minSelect === 1 && group.maxSelect === 1;

function signedDelta(delta: number): string {
  return delta > 0 ? `+ ${formatLkr(delta)}` : `− ${formatLkr(-delta)}`;
}

type ItemDialogProps = {
  item: MenuItem;
  /** The card photo's position before opening, for the Flip. */
  flipState: Flip.FlipState | null;
  onClosed: () => void;
  /** The server's activePeriod: dishes from other meals can be read, not ordered. */
  activePeriod: MealPeriod | null;
};

export function ItemDialog({ item, flipState, onClosed, activePeriod }: ItemDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closingRef = useRef(false);
  const { add } = useCart();
  const [choices, setChoices] = useState<Choices>(() => initialChoices(item));
  const [quantity, setQuantity] = useState(1);
  const titleId = useId();
  const priceNoteId = useId();

  useModal(dialogRef);

  // Entrance.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const ctx = gsap.context(() => {
      if (matchesMedia(MEDIA.reducedMotion)) {
        gsap.from(".dish", { opacity: 0, duration: 0.2, ease: "none" });
        return;
      }
      const photo = dialog.querySelector<HTMLElement>(".dish__media img");
      const flying = Boolean(flipState && photo);
      gsap.from(".dish__ground", { opacity: 0, duration: flying ? 0.35 : 0.3, ease: EASE.out });
      if (flying && flipState && photo) {
        Flip.from(flipState, { targets: photo, duration: 0.6, ease: EASE.inOut, scale: true });
      } else {
        gsap.from(".dish", { y: 24, opacity: 0, duration: 0.45, ease: EASE.out });
      }
      gsap.from(".dish__content > *", {
        y: 14,
        opacity: 0,
        duration: 0.5,
        stagger: 0.04,
        delay: flying ? 0.22 : 0.08,
        ease: EASE.out,
      });
    }, dialog);
    return () => ctx.revert();
  }, [flipState]);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    closingRef.current = true;
    dialog.dataset.closing = "true";
    const done = () => {
      dialog.close();
      onClosed();
    };
    const reduce = matchesMedia(MEDIA.reducedMotion);
    gsap.to(dialog.querySelector(".dish"), {
      y: reduce ? 0 : 16,
      opacity: 0,
      duration: reduce ? 0.15 : 0.2,
      ease: EASE.out,
      onComplete: done,
    });
  }, [onClosed]);

  const toggle = (group: MenuOptionGroup, optionId: string) => {
    setChoices((current) => {
      const chosen = current[group.id] ?? [];
      if (isSingle(group)) return { ...current, [group.id]: [optionId] };
      if (chosen.includes(optionId)) return { ...current, [group.id]: chosen.filter((id) => id !== optionId) };
      if (chosen.length >= group.maxSelect) return current;
      return { ...current, [group.id]: [...chosen, optionId] };
    });
  };

  const optionIds = useMemo(() => Object.values(choices).flat(), [choices]);
  const missing = item.optionGroups.filter((group) => (choices[group.id]?.length ?? 0) < group.minSelect);
  const unit = estimateUnitPrice(item, optionIds);
  const orderable = canOrderNow(item, activePeriod);
  const hours = item.mealPeriod === "all_day" ? null : SERVICE_HOURS[item.mealPeriod];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (missing.length > 0 || !orderable) return;
    add(makeCartLine(item, optionIds, quantity));
    close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="dish-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className="dish"
        data-has-photo={item.imageUrl ? "true" : undefined}
        data-tall={hasTallPhoto(item.id) ? "true" : undefined}
      >
        <div className="dish__ground" aria-hidden="true" />
        {item.imageUrl && (
          <div className="dish__media">
            <img src={item.imageUrl} alt="" data-flip-id={flipId(item)} />
          </div>
        )}
        <form className="dish__content" onSubmit={submit} data-lenis-prevent>
          <div className="dish__head">
            <h2 id={titleId} className="dish__name">
              {item.name}
            </h2>
            <button type="button" className="dish__close" onClick={close} aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <DishMarks item={item} />
          <p className="dish__description">{item.description}</p>
          <dl className="dish__facts">
            <div>
              <dt>Ready in</dt>
              <dd className="numerals">About {item.preparationMinutes} min</dd>
            </div>
            <div>
              <dt>Contains</dt>
              <dd>{item.allergens.length > 0 ? allergenList(item.allergens) : "None of the common allergens"}</dd>
            </div>
          </dl>

          {item.optionGroups.map((group) => {
            const chosen = choices[group.id] ?? [];
            const full = !isSingle(group) && chosen.length >= group.maxSelect;
            return (
              <fieldset key={group.id} className="options">
                <legend className="options__legend">
                  <span className="options__name">{group.name}</span>
                  <span className="options__rule label">{optionRule(group)}</span>
                </legend>
                {group.options.map((option) => {
                  const checked = chosen.includes(option.id);
                  const disabled = !option.isAvailable || (full && !checked);
                  return (
                    <label key={option.id} className="option" data-disabled={disabled ? "true" : undefined}>
                      <input
                        type={isSingle(group) ? "radio" : "checkbox"}
                        name={`${item.id}-${group.id}`}
                        value={option.id}
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggle(group, option.id)}
                      />
                      <span className="option__name">{option.name}</span>
                      <span className="option__meta numerals">
                        {!option.isAvailable ? "Unavailable" : option.priceDelta !== 0 ? signedDelta(option.priceDelta) : ""}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            );
          })}

          <div className="dish__order">
            <QuantityStepper value={quantity} onChange={setQuantity} label={`Quantity of ${item.name}`} />
            <button
              type="submit"
              className="button dish__add"
              disabled={missing.length > 0 || !orderable}
              aria-describedby={priceNoteId}
            >
              {!orderable && hours ? (
                // The reason sits on the button itself; the note below says it in full.
                <span className="numerals">From {hours.from}</span>
              ) : (
                <span>
                  Add<span className="dish__add-long"> to order</span>
                </span>
              )}
              <span className="dish__add-price numerals">{formatLkr(unit * quantity)}</span>
            </button>
          </div>
          <p id={priceNoteId} className="dish__note">
            {!orderable && hours
              ? `Served at ${hours.name.toLowerCase()}, ${hours.from} to ${hours.until}. You can order it then.`
              : missing.length > 0
              ? `Choose ${missing.map((group) => group.name.toLowerCase()).join(" and ")} to continue.`
              : "Prices here are estimates. The final price is confirmed at checkout."}
          </p>
        </form>
      </div>
    </dialog>
  );
}
