"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Card } from "@/component/ui/card";
import { useT } from "@/lib/i18n/useT";

/**
 * The localized 404: it sits under `[lng]/layout.tsx`, so it reads the locale off the route and the
 * i18n provider is already above it. The way out is the dashboard, never the browser's history.
 */
export default function NotFound() {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Card className="flex w-full max-w-[420px] flex-col gap-4 p-5 sm:p-6">
        <h1 className="text-ink text-xl font-semibold">
          {t("dashboard.notFound.title")}
        </h1>
        <p className="text-ink-2 text-sm">{t("dashboard.notFound.body")}</p>
        <Link
          href={`/${lng}/dashboard`}
          className="text-green self-start rounded text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
        >
          {t("dashboard.notFound.back")}
        </Link>
      </Card>
    </main>
  );
}
