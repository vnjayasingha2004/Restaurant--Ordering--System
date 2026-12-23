// Ownership: Member 1 (project owner) — UI/UX.
//
// The curtain between pages. The site answers a click at once:
//   1. A click on a link to another page drops a night-green curtain on that
//      same frame (we catch the click before React Router does).
//   2. Behind it, the router changes page. The heavy work of building the
//      new page happens while the curtain is still and plain, so nothing
//      visibly stutters.
//   3. Once the new page is there, the restaurant's name is written on the
//      curtain, and the curtain lifts away.
// Back/forward (no click) takes steps 2–3 only. A #section or ?query change on
// the same page is not a new page. Any click or key lifts it early. None with
// reduced motion: pages simply change.
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { BRAND } from "../../config/brand";
import { gsap, useGSAP } from "../../lib/gsap";
import { matchesMedia, MEDIA } from "../../lib/media";
import "./RouteCurtain.css";
import { Signature, type SignatureHandle } from "./Signature";

/** Seconds to write the name between pages: quick, but still read as writing. */
const WRITE = 1;

/** If the next page never arrives, lift the curtain anyway. */
const GIVE_UP_MS = 8000;

function Curtain({ arrived, onDone }: { arrived: boolean; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const signature = useRef<SignatureHandle | null>(null);
  const liftRef = useRef<() => void>(() => {});
  const done = useRef(onDone);
  const lenis = useLenis();

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  const { contextSafe } = useGSAP({ scope: rootRef });

  useEffect(() => {
    let lifted = false;
    liftRef.current = contextSafe(() => {
      if (lifted) return;
      lifted = true;
      gsap.to(rootRef.current, {
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 0.65,
        ease: "power3.inOut",
        onComplete: () => done.current(),
      });
    });
  }, [contextSafe]);

  // Skip: only once the new page is there to show.
  useEffect(() => {
    if (!arrived) return;
    const skip = () => {
      signature.current?.finish();
      liftRef.current();
    };
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [arrived]);

  return (
    <div ref={rootRef} className="route-curtain" role="status" aria-label={`Loading ${BRAND.name}`}>
      {arrived && (
        <Signature
          decorative
          className="route-curtain__name"
          duration={WRITE}
          handleRef={signature}
          onWritten={() => gsap.delayedCall(0.18, () => liftRef.current())}
        />
      )}
    </div>
  );
}

/** The internal page a click is heading to, or null if it isn't one we cover. */
function pageLinkTarget(event: MouseEvent): URL | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement)) return null;
  if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return null;
  const url = new URL(link.href);
  if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return null;
  return url;
}

export function RouteCurtain() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // The first page is opened by the opening scene, not by this curtain.
  const [settled, setSettled] = useState(pathname);
  /** Where a click is taking us, until that page (or another) is there. */
  const [heading, setHeading] = useState<string | null>(null);
  const [covering, setCovering] = useState(false);

  // Any page change ends the wait, also when Back was pressed on the way.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setHeading(null);
  }

  useEffect(() => {
    if (heading === null) return;
    const timer = window.setTimeout(() => setHeading(null), GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [heading]);

  useEffect(() => {
    if (matchesMedia(MEDIA.reducedMotion)) return;
    const onClick = (event: MouseEvent) => {
      const url = pageLinkTarget(event);
      if (!url) return;
      // Our curtain now; the router's page change right after it is painted
      // (rAF runs before the paint, the timeout after it).
      event.preventDefault();
      setHeading(url.pathname);
      setCovering(true);
      requestAnimationFrame(() => setTimeout(() => navigate(`${url.pathname}${url.search}${url.hash}`), 0));
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [navigate]);

  const showing = covering || pathname !== settled;
  if (!showing || matchesMedia(MEDIA.reducedMotion)) return null;
  return (
    <Curtain
      arrived={heading === null}
      onDone={() => {
        setSettled(pathname);
        setCovering(false);
      }}
    />
  );
}
