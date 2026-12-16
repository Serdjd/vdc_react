"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import Login from "@/component/login/Login";
import { Card } from "@/component/ui/card";
import { useT } from "@/lib/i18n/useT";

/**
 * The sign-in screen on the paper system (S1, S2).
 *
 * One column, on a paper canvas, with the shared field and button primitives: the login wears the
 * same palette, radii and focus ring as the dashboard. The old fixed-width card and its two tabs
 * are gone — signing up has its own route, so the only affordance left here is a link to it.
 */
export default function LoginPage() {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <main className="bg-canvas flex min-h-svh items-center justify-center px-4 py-8">
      <Card className="flex w-full max-w-md flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-col gap-1.5">
          <Image
            src="/logo-banda.jpg"
            alt=""
            width={447}
            height={447}
            priority
            className="size-14 rounded-full bg-surface object-contain ring-1 ring-border"
          />
          <p className="text-ink-2 text-xs font-semibold uppercase tracking-[0.14em]">
            {t("dashboard.login.brandLine")}
          </p>
          <h1 className="text-ink text-[30px] leading-[1.1] font-semibold tracking-tight">
            {t("dashboard.login.title")}
          </h1>
          <p className="text-ink-2 text-sm">{t("dashboard.login.lede")}</p>
        </div>

        <Login />

        <div className="border-t border-border pt-4">
          <Link
            href={`/${lng}/registry`}
            className="text-green text-sm font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
          >
            {t("dashboard.login.createAccount")}
          </Link>
        </div>

        <p className="text-ink-2 text-xs">{t("dashboard.login.firstTime")}</p>
      </Card>
    </main>
  );
}
