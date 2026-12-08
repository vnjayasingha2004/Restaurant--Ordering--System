// Ownership: Member 1 (project owner) — UI/UX.
//
// The preloader and the hero share one moment: the hero's doorway only opens
// once the preloader has gone. The preloader calls `markIntroDone()`; the hero
// waits with `whenIntroDone()`. With no preloader (repeat visit, reduced
// motion) it resolves on the next frame.
let resolveIntro: () => void = () => {};
let done = false;

const introDone = new Promise<void>((resolve) => {
  resolveIntro = () => {
    done = true;
    resolve();
  };
});

export function markIntroDone() {
  if (!done) resolveIntro();
}

export function whenIntroDone(): Promise<void> {
  return introDone;
}

/** Called by the preloader on mount so the hero knows to wait for it. */
let preloaderActive = false;
export function setPreloaderActive(active: boolean) {
  preloaderActive = active;
}

export function isPreloaderActive() {
  return preloaderActive && !done;
}
