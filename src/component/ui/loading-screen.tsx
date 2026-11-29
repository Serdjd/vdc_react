"use client";

import BandLoader from "@/component/ui/band-loader";
import { useT } from "@/lib/i18n/useT";

/**
 * The waiting state of a route: the band's crest and one honest line of copy.
 *
 * `<output>` carries the implicit status role, so the wait is announced once, so a slow read is not silence for a screen reader user.
 * It needs the translation provider, which is why the root layout's own fallback uses `BandLoader`
 * alone instead of this component.
 */
export default function LoadingScreen({ full = false }: { full?: boolean }) {
  const { t } = useT("auth");

  return (
    <output
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-4 p-6 ${
        full ? "min-h-screen" : "min-h-[60vh]"
      }`}
    >
      <BandLoader />
      <p className="text-ink-2 text-sm">{t("dashboard.loading")}</p>
    </output>
  );
}
