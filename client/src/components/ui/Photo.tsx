// Ownership: Member 1 (project owner) — UI/UX.
//
// Responsive photograph: srcset (800w + full), intrinsic size reserved to
// avoid layout shift, lazy unless `priority` (use priority only for the LCP image).
import type { CSSProperties } from "react";

import type { Photo as PhotoData } from "../../data/photos";

type PhotoProps = {
  photo: PhotoData;
  /** The `sizes` attribute: how wide the image renders at each breakpoint. */
  sizes: string;
  className?: string;
  priority?: boolean;
  /** CSS object-position, to keep the food in frame when cropped. */
  focus?: string;
  /** Empty for purely decorative repeats (the same photo is described elsewhere). */
  decorative?: boolean;
};

export function Photo({ photo, sizes, className, priority = false, focus, decorative = false }: PhotoProps) {
  const style: CSSProperties | undefined = focus ? { objectPosition: focus } : undefined;
  return (
    <img
      className={className}
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={decorative ? "" : photo.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding={priority ? "sync" : "async"}
      style={style}
    />
  );
}
