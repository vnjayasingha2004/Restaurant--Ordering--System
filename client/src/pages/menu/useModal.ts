// Ownership: Member 1 (project owner) — UI/UX.
//
// Opens a native <dialog> as a modal when it mounts and pauses Lenis while it
// is open (the dialog's own scroll area carries data-lenis-prevent). The
// browser handles the focus trap, Escape and returning focus on close.
import { useLenis } from "lenis/react";
import { useLayoutEffect, type RefObject } from "react";

export function useModal(dialogRef: RefObject<HTMLDialogElement | null>) {
  const lenis = useLenis();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Guarded: StrictMode runs this twice, and showModal() on an open dialog throws.
    if (!dialog.open) dialog.showModal();
    lenis?.stop();
    return () => lenis?.start();
  }, [dialogRef, lenis]);
}
