"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/lib/i18n/useT";
import Logout from "./Logout";
import Sidebar, { SectionPills } from "./Sidebar";
import { initials } from "./view";

/**
 * Frame of every dashboard page: one paper surface for navigation and content (S3).
 *
 * From `md` up it is a 248 px rail plus the content column; below `md` the same destinations are
 * the pill row under the header. Both are rendered in reading order — rail, header, sections,
 * content — and the rail is `display:none` on the phone, so keyboard order matches the eye (S2).
 *
 * The header ends on the circular avatar of the session (S1), which opens the account menu with the
 * profile page and the logout action, instead of spelling the name and the logout link out.
 */
export default function DashboardShell({
  userName,
  canManageInvitations = false,
  children,
}: {
  userName?: string;
  /** Only ADMIN and GROUP_LEADER see the invitations destination. */
  canManageInvitations?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Escape closes the menu and hands the focus back to the button; a click anywhere outside closes
  // it leaving the focus where the pointer went.
  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      setMenuOpen(false);
      buttonRef.current?.focus();
    }

    function handleOutside(event: MouseEvent) {
      if (containerRef.current?.contains(event.target as Node)) return;

      setMenuOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutside);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-canvas text-ink md:grid md:grid-cols-[248px_1fr]">
      <Sidebar canManageInvitations={canManageInvitations} />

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

            <div className="relative ml-auto flex items-center gap-4">
              <div ref={containerRef} className="relative">
                <button
                  ref={buttonRef}
                  type="button"
                  aria-label={t("dashboard.account.menuLabel")}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-controls={menuId}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-green-soft text-xs font-semibold text-green ring-1 ring-border transition-colors hover:bg-green/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                >
                  {initials(userName ?? "")}
                </button>

                {menuOpen && (
                  <div
                    id={menuId}
                    role="menu"
                    className="rounded-card border border-border bg-surface absolute top-full right-0 z-30 mt-2 w-48 p-1 shadow-2xl"
                  >
                    <Link
                      role="menuitem"
                      href={`/${lng}/dashboard/profile`}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-field text-ink hover:bg-green-soft hover:text-green flex min-h-11 items-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                    >
                      {t("dashboard.account.profile")}
                    </Link>
                    <Logout />
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <SectionPills canManageInvitations={canManageInvitations} />

        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
