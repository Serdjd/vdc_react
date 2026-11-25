"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/useT";
import Logout from "./Logout";
import Sidebar from "./Sidebar";

/**
 * Frame of every dashboard page: a fixed sidebar from `md` up, a drawer below it, and a header with
 * the logged in user and the logout action.
 */
export default function DashboardShell({
  userName,
  children,
}: {
  userName?: string;
  children: React.ReactNode;
}) {
  const { t } = useT("auth");
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <Sidebar open={menuOpen} onClose={closeMenu} onNavigate={closeMenu} />

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 bg-canvas/90 backdrop-blur border-b border-border">
          <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={t("dashboard.nav.open")}
                aria-expanded={menuOpen}
                className="md:hidden rounded-xl border border-border p-2 text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <p className="md:hidden text-primary text-sm font-semibold">
                {t("dashboard.nav.brand")}
              </p>
            </div>

            <div className="flex items-center gap-4">
              {userName && (
                <p className="text-muted text-sm truncate max-w-40">
                  {userName}
                </p>
              )}
              <Logout />
            </div>
          </div>
        </header>

        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
