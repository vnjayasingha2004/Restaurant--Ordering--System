// Ownership: Member 1 (project owner) — UI/UX.
//
// Everything the page knows about the 3D walk-in WITHOUT loading three.js:
// whether this device should get it, which model to fetch, and a preload
// that runs when someone points at a "Reserve" link (RootLayout).
import { matchesMedia, MEDIA } from "../../lib/media";

/** The evening room, with its lighting baked in (see eveningRoom.ts). */
export const EVENING_MODEL = "/models/lakeside-evening.glb";
// The first desktop model is kept as a backup: set desktop to "/models/lakeside.glb" to go back to it.
export const MODEL_URL: { desktop: string; mobile: string } = { desktop: EVENING_MODEL, mobile: "/models/lakeside-mobile.glb" };
export const DRACO_PATH = "/draco/gltf/";

const VIEW_KEY = "reserve:view";
export type ViewMode = "3d" | "plan";

/** Phones and small tablets get the lighter model (no bevels, no far street). */
export function modelUrl(): string {
  return matchesMedia("(max-width: 48rem)") || matchesMedia(MEDIA.coarsePointer) ? MODEL_URL.mobile : MODEL_URL.desktop;
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Too little memory or too few cores to walk around a room smoothly. */
function isLowEnd(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.deviceMemory !== undefined && nav.deviceMemory < 4) || (navigator.hardwareConcurrency ?? 8) < 4;
}

/** Why the 3D view is off, or null when it can be used. */
export function reasonFor2D(): "no-webgl" | "reduced-motion" | "low-end" | null {
  if (!hasWebGL()) return "no-webgl";
  if (matchesMedia(MEDIA.reducedMotion)) return "reduced-motion";
  if (isLowEnd()) return "low-end";
  return null;
}

/** The diner's own choice wins over the automatic one, for this visit. */
export function preferredView(): ViewMode {
  const chosen = sessionStorage.getItem(VIEW_KEY);
  if (chosen === "3d" || chosen === "plan") return chosen;
  // Phones open on the floor plan: quicker to load and easier to tap. The room is one button away.
  if (matchesMedia("(max-width: 48rem)")) return "plan";
  return reasonFor2D() ? "plan" : "3d";
}

export function rememberView(mode: ViewMode) {
  sessionStorage.setItem(VIEW_KEY, mode);
}

export const loadWalkIn = () => import("./WalkIn");

let preloaded = false;
/** Fetch the 3D code and the model ahead of time. Safe to call often. */
export function preloadWalkIn() {
  if (preloaded || preferredView() !== "3d") return;
  preloaded = true;
  void loadWalkIn().catch(() => undefined);
  void fetch(modelUrl(), { priority: "low" } as RequestInit).catch(() => {
    preloaded = false;
  });
}
