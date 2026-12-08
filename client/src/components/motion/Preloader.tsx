// Ownership: Member 1 (project owner) — UI/UX.
//
// Opening scene, first visit of a browser session. In Sri Lanka an opening
// begins by lighting the brass oil lamp (pol-thel pahana), so the site does
// the same:
//   1. the lake's waterline draws out from the centre;
//   2. the lamp traces itself upward from the water as real assets load
//      (fonts, eager images, window load; not a fake timer);
//   3. its five wicks catch, from the centre outward, and light shimmers on
//      the water;
//   4. "Ayubowan" (welcome) appears; then the scene lifts away and the hero's
//      arch opens where the lamp stood.
// Any click or key skips to the end. Skipped entirely with reduced motion.
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState } from "react";

import { BRAND } from "../../config/brand";
import { EASE, gsap, useGSAP } from "../../lib/gsap";
import { markIntroDone, setPreloaderActive } from "../../lib/intro";
import { MEDIA, matchesMedia } from "../../lib/media";
import "./Preloader.css";

const STORAGE_KEY = "preloader:seen";
/** Hard cap on waiting for assets before the lamp is lit anyway. */
const MAX_WAIT_MS = 1300;

/** Wick tips along the oil dish rim (lamp viewBox units). */
const WICKS = [22, 41, 60, 79, 98];
const WICK_Y = 88;

/** Lamp outline, in drawing order: from the water up to the lotus finial. */
const LAMP_LINES = [
  "M18 288 H102", // foot plate
  "M60 250 C 52 262 34 272 26 286 M60 250 C 68 262 86 272 94 286", // bell foot
  "M60 250 V 226",
  "M51 218 C 51 208 69 208 69 218 C 69 228 51 228 51 218 Z", // lower knop
  "M60 210 V 166",
  "M53 158 C 53 150 67 150 67 158 C 67 166 53 166 53 158 Z", // upper knop
  "M60 150 V 108",
  "M18 92 C 24 112 96 112 102 92", // oil dish
  "M12 92 H108", // rim
  ...WICKS.map((x) => `M${x} 92 V ${WICK_Y}`), // wicks
  "M60 92 V 40", // central spike
  "M60 6 C 51 18 51 30 60 38 C 69 30 69 18 60 6 Z", // lotus bud finial
  "M60 38 C 55 32 52 26 51 20 M60 38 C 65 32 68 26 69 20", // lotus petals
];

const FLAME = "M0 0 C -4.5 -3 -5 -9 0 -17 C 5 -9 4.5 -3 0 0 Z";
const FLAME_CORE = "M0 -1 C -2 -3 -2.2 -6 0 -9.5 C 2.2 -6 2 -3 0 -1 Z";

function shouldShow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(STORAGE_KEY)) return false;
  } catch {
    // Storage blocked (private mode etc.): still fine to show it once per load.
  }
  return !matchesMedia(MEDIA.reducedMotion);
}

function markSeen() {
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // ignore
  }
}

/** One promise per asset still loading, plus how many were already done. */
function collectPendingAssets(): { pending: Promise<unknown>[]; done: number } {
  const pending: Promise<unknown>[] = [];
  let done = 0;

  if (document.fonts.status === "loaded") done += 1;
  else pending.push(document.fonts.ready);

  for (const img of Array.from(document.images)) {
    if (img.loading === "lazy") continue; // below-the-fold images aren't needed now
    if (img.complete) done += 1;
    else pending.push(img.decode().catch(() => undefined));
  }

  if (document.readyState === "complete") done += 1;
  else pending.push(new Promise((resolve) => window.addEventListener("load", resolve, { once: true })));

  return { pending, done };
}

function OpeningScene({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const water = q(".opening__water");
      const lines = q(".opening__line");
      const flames = q(".opening__flame");
      const shimmer = q(".opening__shimmer");
      const glow = q(".opening__glow");
      const greeting = q(".opening__greeting, .opening__welcome");
      const scene = q(".opening__stage, .opening__words");

      gsap.set([...water, ...lines], { strokeDashoffset: 1 });
      gsap.set(flames, { opacity: 0, scale: 0.35, transformOrigin: "50% 100%" });
      gsap.set([glow, shimmer, greeting], { opacity: 0 });
      gsap.set(glow, { scale: 0.7 });

      // The whole outline as one timeline; loading progress scrubs through it.
      const build = gsap.timeline({ paused: true });
      build.to(water, { strokeDashoffset: 0, duration: 1.2, ease: "none" });
      lines.forEach((line, index) =>
        build.to(line, { strokeDashoffset: 0, duration: 0.7, ease: "none" }, index === 0 ? 0.5 : ">-0.45"),
      );

      const { pending, done } = collectPendingAssets();
      const total = pending.length + done;
      let loaded = done;
      const drawTo = (fraction: number, duration = 0.8) => {
        root.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
        return gsap.to(build, { progress: fraction, duration, ease: EASE.out, overwrite: true });
      };
      // Never sit on an empty screen: draw the first stretch straight away.
      drawTo(Math.max(0.25, total === 0 ? 1 : loaded / total), 1);

      let finished = false;
      let cancelled = false; // StrictMode re-runs this effect; ignore the discarded run
      let sceneTimeline: gsap.core.Timeline | null = null;

      const finish = () => {
        if (finished || cancelled) return;
        finished = true;
        clearTimeout(timeout);
        sceneTimeline = gsap
          .timeline({ onComplete: onDone })
          .add(drawTo(1, 0.45))
          .addLabel("lit")
          // Lit from the centre wick outward, as someone would light it.
          .to(flames, { opacity: 1, scale: 1, duration: 0.35, ease: EASE.out, stagger: { each: 0.12, from: "center" } }, "lit")
          .to(glow, { opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" }, "lit")
          .to(shimmer, { opacity: 1, duration: 0.6, ease: "none", stagger: 0.08 }, "lit+=0.2")
          .fromTo(greeting, { y: 10 }, { opacity: 1, y: 0, duration: 0.6, ease: EASE.out, stagger: 0.1 }, "lit+=0.45")
          .addLabel("exit", "lit+=1.5")
          // The scene lifts away; the hero's arch opens where the lamp stood.
          .to(scene, { opacity: 0, y: -14, duration: 0.4, ease: EASE.inOut }, "exit")
          .to(q(".opening__ground"), { opacity: 0, duration: 0.5, ease: "none" }, "exit+=0.15")
          .add(() => markIntroDone(), "exit+=0.1");
      };

      // Skip: any click, tap or key jumps to the exit.
      const skip = () => {
        finish();
        sceneTimeline?.seek("exit");
      };
      root.addEventListener("pointerdown", skip);
      window.addEventListener("keydown", skip);

      for (const task of pending) {
        task.then(() => {
          loaded += 1;
          if (finished || cancelled) return;
          drawTo(loaded / total);
          if (loaded >= total) gsap.delayedCall(0.35, finish);
        });
      }
      const timeout = window.setTimeout(finish, MAX_WAIT_MS);
      if (pending.length === 0) gsap.delayedCall(0.9, finish);

      return () => {
        cancelled = true;
        clearTimeout(timeout);
        root.removeEventListener("pointerdown", skip);
        window.removeEventListener("keydown", skip);
      };
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      className="opening"
      role="progressbar"
      aria-label={`Opening ${BRAND.name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
    >
      <div className="opening__ground" />
      <div className="opening__glow" aria-hidden="true" />

      <svg className="opening__stage" viewBox="-60 0 240 330" aria-hidden="true">
        <defs>
          <linearGradient id="opening-flame" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--chilli)" }} />
            <stop offset="0.35" style={{ stopColor: "var(--wicker)" }} />
            <stop offset="1" style={{ stopColor: "var(--lime)" }} />
          </linearGradient>
        </defs>

        {/* The lake: drawn from the middle outward, then light on the water. */}
        <path className="opening__water" pathLength={1} d="M60 292 H-60 M60 292 H180" />
        <g className="opening__reflection">
          <path className="opening__shimmer" d="M44 302 H76" />
          <path className="opening__shimmer" d="M30 311 H58 M66 311 H90" />
          <path className="opening__shimmer" d="M50 320 H70" />
        </g>

        {LAMP_LINES.map((d) => (
          <path key={d} className="opening__line" pathLength={1} d={d} />
        ))}

        {WICKS.map((x) => (
          <g key={x} transform={`translate(${x} ${WICK_Y})`}>
            <g className="opening__flame">
              <g className="opening__flicker">
                <path d={FLAME} fill="url(#opening-flame)" />
                <path d={FLAME_CORE} className="opening__core" />
              </g>
            </g>
          </g>
        ))}
      </svg>

      <p className="opening__words">
        <span className="opening__greeting sinhala" lang="si">
          {BRAND.greeting}
        </span>
        <span className="opening__welcome">Welcome to {BRAND.name}</span>
      </p>

      <button type="button" className="opening__skip label">
        Skip
      </button>
    </div>
  );
}

export function Preloader() {
  const [show, setShow] = useState(() => {
    const visible = shouldShow();
    setPreloaderActive(visible);
    if (!visible) markIntroDone();
    return visible;
  });
  if (!show) return null;
  return (
    <OpeningScene
      onDone={() => {
        markSeen();
        markIntroDone();
        setShow(false);
      }}
    />
  );
}
