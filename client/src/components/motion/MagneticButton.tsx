// Ownership: Member 1 (project owner) — UI/UX.
//
// A button or link that pulls gently toward the pointer. Renders a router <Link>
// when given `to`, an <a> when given `href`, otherwise a <button>. The pull only
// runs with a fine pointer and no reduced-motion preference.
import { useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

import { gsap, MOTION_CONDITIONS, useGSAP } from "../../lib/gsap";
import { ArrowIcon } from "../ui/icons";
import { MEDIA } from "../../lib/media";
import "./MagneticButton.css";

type BaseProps = {
  children: ReactNode;
  className?: string;
  /** How far the button follows the pointer, as a fraction of the offset (0–1). */
  strength?: number;
  variant?: "solid" | "ghost";
  /** Trailing arrow that nudges right on hover. */
  arrow?: boolean;
};

type AsLink = BaseProps & { to: LinkProps["to"]; href?: never } & Omit<LinkProps, "to" | "children" | "className">;
type AsAnchor = BaseProps & { href: string; to?: never } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "className">;
type AsButton = BaseProps & { to?: never; href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

export type MagneticButtonProps = AsLink | AsAnchor | AsButton;

export function MagneticButton(props: MagneticButtonProps) {
  const { children, className = "", strength = 0.3, variant = "solid", arrow = false, ...rest } = props;
  const zoneRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      // The wrapper moves (not the button), so the button's own :active
      // scale(0.97) press never fights GSAP for `transform`.
      const zone = zoneRef.current;
      const label = zone?.querySelector<HTMLElement>(".magnetic__label");
      if (!zone || !label) return;

      const mm = gsap.matchMedia();
      mm.add(`${MOTION_CONDITIONS.motion} and ${MEDIA.finePointer}`, () => {
        const moveX = gsap.quickTo(zone, "x", { duration: 0.5, ease: "power3.out" });
        const moveY = gsap.quickTo(zone, "y", { duration: 0.5, ease: "power3.out" });
        const labelX = gsap.quickTo(label, "x", { duration: 0.5, ease: "power3.out" });
        const labelY = gsap.quickTo(label, "y", { duration: 0.5, ease: "power3.out" });
        let centre = { x: 0, y: 0 };

        const onEnter = () => {
          // Measure once per hover: measuring on every move would chase our own offset.
          const rect = zone.getBoundingClientRect();
          const x = Number(gsap.getProperty(zone, "x")) || 0;
          const y = Number(gsap.getProperty(zone, "y")) || 0;
          centre = { x: rect.left - x + rect.width / 2, y: rect.top - y + rect.height / 2 };
        };
        const onMove = (event: PointerEvent) => {
          const dx = event.clientX - centre.x;
          const dy = event.clientY - centre.y;
          moveX(dx * strength);
          moveY(dy * strength);
          labelX(dx * strength * 0.35);
          labelY(dy * strength * 0.35);
        };
        // Settle back with a soft spring: decorative motion, low bounce.
        const onLeave = () => {
          gsap.to([zone, label], { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.55)", overwrite: true });
        };

        zone.addEventListener("pointerenter", onEnter);
        zone.addEventListener("pointermove", onMove);
        zone.addEventListener("pointerleave", onLeave);
        return () => {
          zone.removeEventListener("pointerenter", onEnter);
          zone.removeEventListener("pointermove", onMove);
          zone.removeEventListener("pointerleave", onLeave);
          gsap.set([zone, label], { clearProps: "transform" });
        };
      });
      return () => mm.revert();
    },
    { scope: zoneRef, dependencies: [strength] },
  );

  const classes = `button ${variant === "ghost" ? "button--ghost" : ""} ${className}`.replace(/\s+/g, " ").trim();
  const content = (
    <span className="magnetic__label">
      {children}
      {arrow && <ArrowIcon className="button__arrow" />}
    </span>
  );

  let element: ReactNode;
  if (rest.to !== undefined) {
    element = (
      <Link {...(rest as Omit<AsLink, keyof BaseProps>)} className={classes}>
        {content}
      </Link>
    );
  } else if (rest.href !== undefined) {
    element = (
      <a {...(rest as Omit<AsAnchor, keyof BaseProps>)} className={classes}>
        {content}
      </a>
    );
  } else {
    const buttonProps = rest as Omit<AsButton, keyof BaseProps>;
    element = (
      <button type="button" {...buttonProps} className={classes}>
        {content}
      </button>
    );
  }

  return (
    <span ref={zoneRef} className="magnetic">
      {element}
    </span>
  );
}
