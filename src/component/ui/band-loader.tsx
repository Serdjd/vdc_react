import Image from "next/image";

/**
 * The band's crest, drawn for the waiting states.
 *
 * Decorative on purpose: `aria-hidden` keeps it out of the accessibility tree, so the caller says
 * what is happening through its own text (`LoadingScreen`) or says nothing at all when it has no
 * translation provider yet (the root layout's suspense fallback).
 */
export default function BandLoader() {
  return (
    <span
      aria-hidden="true"
      className="relative flex size-28 items-center justify-center"
    >
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-border border-t-green [animation-duration:1.6s]" />
      <Image
        src="/logo-banda.jpg"
        alt=""
        width={447}
        height={447}
        priority
        className="size-20 rounded-full bg-surface object-contain ring-1 ring-border"
      />
    </span>
  );
}
