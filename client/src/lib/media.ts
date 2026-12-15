// Ownership: Member 1 (project owner) — UI/UX.
//
// Media-query hooks shared by the motion layer (reduced motion, pointer type).
import { useCallback, useSyncExternalStore } from "react";

export const MEDIA = {
  reducedMotion: "(prefers-reduced-motion: reduce)",
  /** A mouse or trackpad: the only case where the custom cursor and magnetic pull run. */
  finePointer: "(hover: hover) and (pointer: fine)",
  /** Touch-first devices: Lenis smoothing is turned off here. */
  coarsePointer: "(pointer: coarse)",
} as const;

export function matchesMedia(query: string): boolean {
  return typeof window !== "undefined" && window.matchMedia(query).matches;
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const usePrefersReducedMotion = () => useMediaQuery(MEDIA.reducedMotion);
export const useHasFinePointer = () => useMediaQuery(MEDIA.finePointer);
export const useIsCoarsePointer = () => useMediaQuery(MEDIA.coarsePointer);
