// Ownership: Member 1 (project owner) — UI/UX.
//
// The arched doorway the hero opens through. The opening scene's lamp stands
// in the same spot, so the hero appears to open where the lamp was lit.
export type ArchRect = { left: number; top: number; width: number; height: number };

export function getArchRect(viewportWidth: number, viewportHeight: number): ArchRect {
  const narrow = viewportWidth < 768;
  const width = Math.round(narrow ? viewportWidth * 0.56 : Math.min(viewportWidth * 0.22, 380));
  const height = Math.round(Math.min(width * 1.55, viewportHeight * 0.62));
  return {
    left: Math.round((viewportWidth - width) / 2),
    top: Math.round((viewportHeight - height) / 2),
    width,
    height,
  };
}

/** clip-path for an element covering the viewport, cut to the arch. */
export function archClipPath(rect: ArchRect, viewportWidth: number, viewportHeight: number): string {
  const right = viewportWidth - rect.left - rect.width;
  const bottom = viewportHeight - rect.top - rect.height;
  const radius = rect.width / 2;
  return `inset(${rect.top}px ${right}px ${bottom}px ${rect.left}px round ${radius}px ${radius}px 0px 0px)`;
}

export const FULL_CLIP = "inset(0px 0px 0px 0px round 0px 0px 0px 0px)";
