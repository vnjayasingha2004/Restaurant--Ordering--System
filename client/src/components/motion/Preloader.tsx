// Ownership: Member 1 (project owner) — UI/UX.
//
// Opening scene, once per visit, on the home page only. On a dark ground the restaurant's
// name is written by hand, slowly (Signature.tsx): "Lakeside", then
// "Restaurant", then a swash. A quiet line says where we are. Then the scene
// lifts away and the hero's arch opens.
//   - First visit in a browser session: written slowly (about 3 s).
//   - Never again in that session, and never on a deep link (/menu, /reserve,
//     /checkout, /track): those people came to do something.
// It also waits for the page's own assets (fonts, eager images, window load)
// so the home page is ready behind it, never longer than MAX_WAIT_MS more.
// Any click or key skips to the end. Skipped entirely with reduced motion.
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState } from "react";

import { BRAND } from "../../config/brand";
import { EASE, gsap, useGSAP } from "../../lib/gsap";
import { markIntroDone, setPreloaderActive } from "../../lib/intro";
import { MEDIA, matchesMedia } from "../../lib/media";
import "./Preloader.css";
import { Signature, type SignatureHandle } from "./Signature";

const STORAGE_KEY = "preloader:seen";
/** Once the name is written, wait at most this much longer for assets. */
const MAX_WAIT_MS = 1300;
const WRITE_FIRST = 3.1;
const WRITE_AGAIN = 1.6;

function hasSeen(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false; // Storage blocked (private mode etc.): treat as a first visit.
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // ignore
  }
}

/** Resolves when the assets the first screen needs have loaded. */
function assetsReady(): Promise<unknown> {
  const pending: Promise<unknown>[] = [document.fonts.ready];
  for (const img of Array.from(document.images)) {
    if (img.loading !== "lazy" && !img.complete) pending.push(img.decode().catch(() => undefined));
  }
  if (document.readyState !== "complete") {
    pending.push(new Promise((resolve) => window.addEventListener("load", resolve, { once: true })));
  }
  return Promise.all(pending);
}

function OpeningScene({ slow, onDone }: { slow: boolean; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const signature = useRef<SignatureHandle | null>(null);
  const exitRef = useRef<() => void>(() => {});
  const lenis = useLenis();

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      let left = false;
      let cancelled = false; // StrictMode re-runs this effect; ignore the discarded run

      const exit = () => {
        if (left || cancelled) return;
        left = true;
        gsap
          .timeline({ onComplete: onDone })
          .to(".opening__words", { opacity: 0, y: -16, duration: 0.5, ease: EASE.inOut })
          .add(() => markIntroDone(), 0.2)
          .to(".opening__ground", { opacity: 0, duration: 0.55, ease: "none" }, 0.2);
      };
      exitRef.current = exit;

      // Leave when the name is written and the page behind is ready.
      const ready = Promise.race([assetsReady(), new Promise((resolve) => setTimeout(resolve, 6000))]);
      const written = new Promise<void>((resolve) => {
        root.addEventListener("signature:written", () => resolve(), { once: true });
      });
      written.then(() => {
        gsap.to(".opening__place", { opacity: 1, y: 0, duration: 0.6, ease: EASE.out });
        Promise.race([ready, new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS))]).then(() =>
          gsap.delayedCall(slow ? 0.7 : 0.35, exit),
        );
      });

      // Skip: any click, tap or key finishes the writing and leaves.
      const skip = () => {
        signature.current?.finish();
        exit();
      };
      root.addEventListener("pointerdown", skip);
      window.addEventListener("keydown", skip);
      return () => {
        cancelled = true;
        root.removeEventListener("pointerdown", skip);
        window.removeEventListener("keydown", skip);
      };
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="opening" role="status" aria-label={`Opening ${BRAND.name}`}>
      <div className="opening__ground" />
      <div className="opening__words">
        <Signature
          className="opening__name"
          duration={slow ? WRITE_FIRST : WRITE_AGAIN}
          handleRef={signature}
          onWritten={() => rootRef.current?.dispatchEvent(new Event("signature:written"))}
        />
        <p className="opening__place label">{BRAND.tagline}</p>
      </div>
      <button type="button" className="opening__skip label" onClick={() => exitRef.current()}>
        Skip
      </button>
    </div>
  );
}

export function Preloader() {
  const [scene] = useState(() => {
    const visible =
      typeof window !== "undefined" &&
      window.location.pathname === "/" &&
      !hasSeen() &&
      !matchesMedia(MEDIA.reducedMotion);
    setPreloaderActive(visible);
    if (!visible) markIntroDone();
    return visible ? { slow: !hasSeen() } : null;
  });
  const [show, setShow] = useState(scene !== null);
  if (!show || !scene) return null;
  return (
    <OpeningScene
      slow={scene.slow}
      onDone={() => {
        markSeen();
        markIntroDone();
        setShow(false);
      }}
    />
  );
}
