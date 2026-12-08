// Ownership: Member 1 (project owner) — UI/UX.
//
// Six signature dishes, as an editorial list
// (diners read menus top to bottom). With a mouse, the dish's photograph follows the
// pointer and leans with its speed; on touch, a row opens to show the photo.
// Prices are plain numerals on this browsing surface (see DESIGN.md).
import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Photo } from "../../components/ui/Photo";
import { ChilliIcon, LeafIcon } from "../../components/ui/icons";
import { signatureHref, SIGNATURES, SPICE_LEVELS, type Signature } from "../../data/home";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import { MEDIA, useHasFinePointer } from "../../lib/media";
import "./Signatures.css";

const formatPrice = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 }).format;

function Marks({ dish }: { dish: Signature }) {
  const spice = SPICE_LEVELS[dish.spice];
  return (
    <span className="sig__marks">
      <span className="sig__chillies" role="img" aria-label={`Spice: ${spice.name}`}>
        {Array.from({ length: dish.spice }, (_, i) => (
          <ChilliIcon key={i} className="sig__chilli" />
        ))}
      </span>
      {dish.vegetarian && <LeafIcon className="sig__leaf" title="Vegetarian" />}
    </span>
  );
}

function RowBody({ dish }: { dish: Signature }) {
  return (
    <>
      <span className="sig__names">
        <span className="sig__name">{dish.name}</span>
        <span className="sig__meal label">{MEAL_LABEL[dish.meal ?? "all_day"]}</span>
      </span>
      <span className="sig__description">{dish.description}</span>
      <Marks dish={dish} />
      <span className="sig__price numerals">{formatPrice(dish.price)}</span>
    </>
  );
}

const MEAL_LABEL = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", all_day: "All day" } as const;

/** Mouse: rows link to the menu; one floating photo follows the pointer. */
function PointerList() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const list = root?.querySelector<HTMLElement>(".sig__list");
      const follower = root?.querySelector<HTMLElement>(".sig__follower");
      if (!root || !list || !follower) return;
      const mm = gsap.matchMedia();

      mm.add(`${MOTION_CONDITIONS.motion} and ${MEDIA.finePointer}`, () => {
        gsap.set(follower, { xPercent: -50, yPercent: -50, autoAlpha: 0, scale: 0.92 });
        const x = gsap.quickTo(follower, "x", { duration: 0.6, ease: "power3.out" });
        const y = gsap.quickTo(follower, "y", { duration: 0.6, ease: "power3.out" });
        const rotate = gsap.quickTo(follower, "rotation", { duration: 0.7, ease: "power3.out" });
        let lastX = 0;
        let pointerX = -1;
        let pointerY = -1;
        let shown = false;

        const onMove = (event: PointerEvent) => {
          pointerX = event.clientX;
          pointerY = event.clientY;
          x(event.clientX);
          y(event.clientY);
          // Lean with the pointer's speed, then settle back to upright.
          rotate(gsap.utils.clamp(-9, 9, (event.clientX - lastX) * 0.45));
          lastX = event.clientX;
        };
        const onEnter = (event: PointerEvent) => {
          shown = true;
          lastX = pointerX = event.clientX;
          pointerY = event.clientY;
          gsap.set(follower, { x: event.clientX, y: event.clientY });
          gsap.to(follower, { autoAlpha: 1, scale: 1, duration: 0.25, ease: EASE.out, overwrite: "auto" });
        };
        // Exit faster than enter.
        const onLeave = () => {
          shown = false;
          gsap.to(follower, { autoAlpha: 0, scale: 0.92, rotation: 0, duration: 0.18, ease: EASE.out, overwrite: "auto" });
        };

        // Scrolling moves the list under a still pointer without any pointer
        // events, so re-check what is under it: swap the photo, or let it go.
        const onScroll = () => {
          if (!shown) return;
          const row = document.elementFromPoint(pointerX, pointerY)?.closest<HTMLElement>(".sig__row");
          if (row && list.contains(row)) setActive(row.dataset.dish ?? null);
          else {
            onLeave();
            setActive(null);
          }
        };

        list.addEventListener("pointermove", onMove);
        list.addEventListener("pointerenter", onEnter);
        list.addEventListener("pointerleave", onLeave);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
          window.removeEventListener("scroll", onScroll);
          list.removeEventListener("pointermove", onMove);
          list.removeEventListener("pointerenter", onEnter);
          list.removeEventListener("pointerleave", onLeave);
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef}>
      <ul className="sig__list" onPointerLeave={() => setActive(null)}>
        {SIGNATURES.map((dish) => (
          <li key={dish.id}>
            <Link
              to={signatureHref(dish)}
              className="sig__row"
              data-dish={dish.id}
              data-cursor="view"
              onPointerEnter={() => setActive(dish.id)}
              onFocus={() => setActive(dish.id)}
            >
              <RowBody dish={dish} />
            </Link>
          </li>
        ))}
      </ul>
      <div className="sig__follower" aria-hidden="true">
        {SIGNATURES.map((dish) => (
          <Photo
            key={dish.id}
            photo={dish.photo}
            sizes="20vw"
            decorative
            className={dish.id === active ? "is-active" : undefined}
          />
        ))}
      </div>
    </div>
  );
}

/** Touch: each row is a disclosure that opens to show the photograph. */
function TouchList() {
  const [open, setOpen] = useState<string | null>(null);
  const baseId = useId();
  return (
    <ul className="sig__list">
      {SIGNATURES.map((dish) => {
        const isOpen = open === dish.id;
        const panelId = `${baseId}-${dish.id}`;
        return (
          <li key={dish.id} className="sig__item" data-open={isOpen}>
            <button
              type="button"
              className="sig__row"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : dish.id)}
            >
              <RowBody dish={dish} />
            </button>
            <div id={panelId} className="sig__panel" role="region" aria-label={dish.name}>
              <div className="sig__panel-inner">
                <Photo photo={dish.photo} sizes="90vw" />
                <Link to={signatureHref(dish)} className="sig__panel-link link-draw" tabIndex={isOpen ? 0 : -1}>
                  See it on the menu
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Signatures() {
  const finePointer = useHasFinePointer();
  return (
    <section className="sig" aria-labelledby="sig-title">
      <div className="container">
        <div className="sig__head">
          <h2 id="sig-title" className="sig__title">
            Six dishes we are known for
          </h2>
          <p className="sig__note">Prices in rupees, service included.</p>
        </div>
        {finePointer ? <PointerList /> : <TouchList />}
      </div>
    </section>
  );
}
