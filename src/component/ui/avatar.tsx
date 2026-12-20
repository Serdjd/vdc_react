"use client";

import { useEffect, useRef, useState } from "react";
import { initials } from "@/component/dashboard/view";

/**
 * The circular avatar of a member: their photo through the session proxy when they have one, and
 * their initials otherwise or when the photo fails to load.
 *
 * The photo is a native `<img>` with lazy loading: the proxy is private to the session, so the
 * optimizer cannot fetch it, and the fallback listens to the element directly (a framework image
 * component rewrites `src` on an `onError`, which would lose the proxy path). Sizes come from the
 * caller's `className`, so the list and the detail use the same primitive at their own scale.
 */
export function Avatar({
  id,
  name,
  photoPath,
  className = "",
}: {
  id: number;
  name: string;
  photoPath: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const photoRef = useRef<HTMLImageElement>(null);
  const showingPhoto = photoPath !== null && !failed;

  useEffect(() => {
    const photo = photoRef.current;
    if (!photo || !showingPhoto) return;

    // An image that already failed before hydration has no intrinsic width and its error event is
    // gone, so it is checked once on mount.
    if (photo.complete && photo.naturalWidth === 0) setFailed(true);

    function markFailed() {
      setFailed(true);
    }

    photo.addEventListener("error", markFailed);

    return () => photo.removeEventListener("error", markFailed);
  }, [showingPhoto]);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-soft text-green ring-1 ring-border ${className}`}
    >
      {showingPhoto ? (
        // biome-ignore lint/performance/noImgElement: the session proxy is private, so the optimizer cannot fetch it; a framework image would also rewrite the proxy path on error.
        <img
          ref={photoRef}
          src={`/api/members/${id}/photo`}
          alt={name}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <span className="font-semibold" aria-hidden="true">
          {initials(name)}
        </span>
      )}
    </span>
  );
}
