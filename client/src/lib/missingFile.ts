// Ownership: Member 1 (project owner) — UI/UX.

/** Each browser words a page file that failed to download differently. */
export function isMissingFile(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /dynamically imported module|importing a module script failed|unable to preload css/i.test(error.message);
}
