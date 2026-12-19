"use client";

import { useEffect } from "react";
import { Button } from "@/component/ui/button";
import { Card } from "@/component/ui/card";
import { useT } from "@/lib/i18n/useT";

/**
 * The boundary of one route: it renders inside `[lng]/layout.tsx`, so the i18n provider is above it
 * and every word of the screen is the user's own language.
 *
 * The failure is logged once per mount, and the only action offered is Next's own `reset`, which
 * re-renders the segment instead of reloading the whole app.
 */
export default function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useT("app");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Card className="flex w-full max-w-[420px] flex-col gap-4 p-5 sm:p-6">
        <h1 className="text-ink text-xl font-semibold">
          {t("dashboard.errorBoundary.title")}
        </h1>
        <p className="text-ink-2 text-sm">
          {t("dashboard.errorBoundary.body")}
        </p>
        <Button
          type="button"
          variant="solid"
          className="self-start"
          onClick={reset}
        >
          {t("dashboard.errorBoundary.retry")}
        </Button>
      </Card>
    </main>
  );
}
