// Ownership: Member 1 (project owner) — UI/UX.
//
// Authored single-stroke icons, one weight (1.5) and one box (24). Paths use
// pathLength="1" so CSS/GSAP can draw them with stroke-dashoffset 1 → 0.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function Icon({ title, children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      {...props}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** A single curled chilli with its stalk. */
export function ChilliIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path pathLength={1} d="M14.5 6.5c2.6.4 4 2.6 3.2 5.4-1.2 4.4-6.2 8-11.6 8.6-.9.1-1.2-.9-.5-1.4 3.2-2.1 5.4-4.6 6.1-8 .5-2.6 1.2-4.9 2.8-4.6Z" />
      <path pathLength={1} d="M14.5 6.5c.1-1.6 1-2.8 2.6-3.3" />
    </Icon>
  );
}

/** A curry leaf: vegetarian marker. */
export function LeafIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path pathLength={1} d="M5 19c0-8 5.5-13.5 14-14 .4 8.6-5 14-13 14H5Z" />
      <path pathLength={1} d="M5 19 13.5 10.5" />
    </Icon>
  );
}

export function ArrowIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5" />
    </Icon>
  );
}

/** Points down; rotate it to point up. */
export function ChevronIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 9.5 12 15.5 18 9.5" />
    </Icon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
    </Icon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  );
}

/** A covered dish (cloche): the basket. */
export function BasketIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 17.5h17M5 17.5a7 7 0 0 1 14 0M12 10.5V9M10.5 9h3" />
    </Icon>
  );
}
