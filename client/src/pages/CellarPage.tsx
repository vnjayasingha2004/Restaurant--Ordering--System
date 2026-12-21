// Ownership: Member 1 (project owner) — UI/UX.
//
// The cellar collection, laid out like a catalogue rather than a menu: one
// tall photograph per piece, a catalogue number, the age or vintage. Opening
// a piece shows its story and lets the guest reserve it with a table; the
// reserve page carries it through (?bottle=<id>) and the booking keeps it.
// Nothing is paid here.
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { CloseIcon } from "../components/ui/icons";
import { Photo } from "../components/ui/Photo";
import { BRAND } from "../config/brand";
import { CELLAR_BACKDROP, CELLAR_BOTTLES, CELLAR_SHELVES, type CellarBottle, type CellarShelf } from "../data/cellar";
import { EASE, gsap, MOTION_CONDITIONS, useGSAP, type MotionConditions } from "../lib/gsap";
import { matchesMedia, MEDIA } from "../lib/media";
import { formatLkr } from "../lib/price";
import { useModal } from "./menu/useModal";
import "./Cellar.css";

type ShelfChoice = CellarShelf | "all";

const catalogueNumber = (bottle: CellarBottle) =>
  `No. ${String(CELLAR_BOTTLES.indexOf(bottle) + 1).padStart(2, "0")}`;

export function CellarPage() {
  const [shelf, setShelf] = useState<ShelfChoice>("all");
  const [open, setOpen] = useState<CellarBottle | null>(null);
  const gridRef = useRef<HTMLOListElement>(null);
  const shown = shelf === "all" ? CELLAR_BOTTLES : CELLAR_BOTTLES.filter((bottle) => bottle.shelf === shelf);

  // The pieces rise into place, again each time the shelf changes.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_CONDITIONS, (context) => {
        const { reduce } = context.conditions as MotionConditions;
        gsap.from(".piece", reduce
          ? { autoAlpha: 0, duration: 0.3, ease: "none" }
          : { autoAlpha: 0, y: 48, duration: 0.9, ease: EASE.settle, stagger: 0.06 });
      });
    },
    { scope: gridRef, dependencies: [shelf], revertOnUpdate: true },
  );

  return (
    <>
      <title>{`The cellar · ${BRAND.name}`}</title>
      <div className="collection" data-surface="dark">
        <header className="collection__hero" data-header="clear">
          <div className="collection__backdrop" aria-hidden="true">
            <Photo photo={CELLAR_BACKDROP} sizes="100vw" priority decorative />
          </div>
          <div className="collection__hero-inner container">
            <p className="collection__eyebrow label">The cellar</p>
            <h1 className="collection__title">The collection.</h1>
            <p className="collection__lead">
              Choose something here and it will be waiting at your table when you sit down. Opened, on ice or still in
              the pot. You only pay on the night.
            </p>
          </div>
        </header>

        <div className="collection__body container">
          <div className="collection__shelves" role="group" aria-label="Show">
            <button type="button" className="shelf-button" aria-pressed={shelf === "all"} onClick={() => setShelf("all")}>
              Everything
            </button>
            {CELLAR_SHELVES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="shelf-button"
                aria-pressed={shelf === item.id}
                onClick={() => setShelf(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>

          <ol className="collection__grid" ref={gridRef} role="list">
            {shown.map((bottle) => (
              <li key={bottle.id} className="piece">
                <button
                  type="button"
                  className="piece__button"
                  data-cursor="view"
                  aria-haspopup="dialog"
                  onClick={() => setOpen(bottle)}
                >
                  <span className="piece__media">
                    <Photo photo={bottle.photo} sizes="(min-width: 64em) 22vw, (min-width: 40em) 45vw, 90vw" />
                  </span>
                  <span className="piece__number label numerals">{catalogueNumber(bottle)}</span>
                  <span className="piece__text">
                    <span className="piece__mark numerals">{bottle.mark}</span>
                    <span className="piece__name">{bottle.name}</span>
                    <span className="piece__from">{bottle.from}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <p className="collection__foot">
            This is only the part we like to show off. Ask at your table for the full list of a hundred and twenty wines.
          </p>
        </div>
      </div>

      {open && <BottleDialog key={open.id} bottle={open} onClosed={() => setOpen(null)} />}
    </>
  );
}

type BottleDialogProps = {
  bottle: CellarBottle;
  onClosed: () => void;
};

function BottleDialog({ bottle, onClosed }: BottleDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModal(dialogRef);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      if (matchesMedia(MEDIA.reducedMotion)) {
        gsap.from(".bottle", { opacity: 0, duration: 0.2, ease: "none" });
        return;
      }
      gsap.from(".bottle", { opacity: 0, y: 40, duration: 0.5, ease: EASE.out });
      gsap.from(".bottle__media img", { scale: 1.12, duration: 1.2, ease: EASE.settle });
      gsap.from(".bottle__text > *", { opacity: 0, y: 16, duration: 0.5, stagger: 0.05, delay: 0.12 });
    }, dialogRef);
    return () => ctx.revert();
  }, []);

  const close = () => {
    const dialog = dialogRef.current;
    if (!dialog) return onClosed();
    dialog.setAttribute("data-closing", "");
    gsap.to(".bottle", {
      opacity: 0,
      y: 24,
      duration: 0.2,
      ease: EASE.out,
      onComplete: () => {
        dialog.close();
        onClosed();
      },
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className="bottle-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <article className="bottle" data-surface="dark">
        <div className="bottle__media">
          <Photo photo={bottle.photo} sizes="(min-width: 48em) 40vw, 100vw" priority />
        </div>
        <div className="bottle__text">
          <p className="bottle__number label numerals">{catalogueNumber(bottle)}</p>
          <p className="bottle__mark numerals">{bottle.mark}</p>
          <h2 id={titleId} className="bottle__name">
            {bottle.name}
          </h2>
          <p className="bottle__from label">{bottle.from}</p>
          <p className="bottle__note">{bottle.note}</p>
          <dl className="bottle__facts">
            <div>
              <dt className="label">At your table</dt>
              <dd>{bottle.serve}</dd>
            </div>
            <div>
              <dt className="label">On the night</dt>
              <dd className="numerals">{formatLkr(bottle.price)}</dd>
            </div>
          </dl>
          <div className="bottle__actions">
            <Link className="button bottle__reserve" to={`/reserve?bottle=${bottle.id}`}>
              Reserve it with a table
            </Link>
            <button type="button" className="button button--ghost" onClick={close}>
              Keep looking
            </button>
          </div>
          <p className="bottle__small">Nothing is charged now. If you change your mind, just tell us on the night.</p>
        </div>
        <button type="button" className="bottle__close" aria-label="Close" onClick={close}>
          <CloseIcon width={20} height={20} />
        </button>
      </article>
    </dialog>
  );
}
