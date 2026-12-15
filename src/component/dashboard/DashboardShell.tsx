"use client";

import Image from "next/image";
import { useT } from "@/lib/i18n/useT";
import Logout from "./Logout";
import Sidebar, { SectionPills } from "./Sidebar";

/**
 * Frame of every dashboard page: one paper surface for navigation and content (S3).
 *
 * From `md` up it is a 248 px rail plus the content column; below `md` the same destinations are
 * the pill row under the header. Both are rendered in reading order — rail, header, sections,
 * content — and the rail is `display:none` on the phone, so keyboard order matches the eye (S2).
 */
export default function DashboardShell({
  userName,
  children,
}: {
  userName?: string;
  children: React.ReactNode;
}) {
  const { t } = useT("app");

  return (
    <div className="min-h-screen bg-canvas text-ink md:grid md:grid-cols-[248px_1fr]">
      <Sidebar />

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-border bg-surface text-ink">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <div className="flex items-center gap-2 md:hidden">
              <Image
                src="/logo-banda.jpg"
                alt=""
                width={447}
                height={447}
                className="size-7 rounded-full bg-surface object-contain ring-1 ring-border"
              />
              <p className="text-sm font-semibold tracking-tight text-ink">
                {t("dashboard.nav.brand")}
              </p>
            </div>

            <div className="ml-auto flex items-center gap-4">
              {userName && (
                <p className="max-w-40 truncate text-sm text-ink-2">
                  {userName}
                </p>
              )}
              <Logout />
            </div>
          </div>
        </header>

        <SectionPills />

        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
