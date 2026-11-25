"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/useT";

interface Section {
  /** Path after the locale segment. */
  segment: string;
  labelKey: string;
  icon: React.ReactNode;
}

function Icon({ path }: { path: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={path} />
    </svg>
  );
}

/**
 * The four entries of the dashboard.
 *
 * The overview is an exact match because every other section lives under it; the rest also match
 * their detail pages, so `/dashboard/inventory/12` keeps `Inventario` selected.
 */
const SECTIONS: Section[] = [
  {
    segment: "dashboard",
    labelKey: "dashboard.nav.overview",
    icon: <Icon path="M3 12l9-9 9 9M5 10v10h14V10" />,
  },
  {
    segment: "dashboard/inventory",
    labelKey: "dashboard.nav.inventory",
    icon: <Icon path="M4 7h16M4 12h16M4 17h10" />,
  },
  {
    segment: "dashboard/members",
    labelKey: "dashboard.nav.members",
    icon: (
      <Icon path="M16 21v-2a4 4 0 00-8 0v2M12 11a4 4 0 100-8 4 4 0 000 8" />
    ),
  },
  {
    segment: "dashboard/settings",
    labelKey: "dashboard.nav.settings",
    icon: (
      <Icon path="M12 15a3 3 0 100-6 3 3 0 000 6M4 12h2m12 0h2M12 4v2m0 12v2" />
    ),
  },
];

export default function Sidebar({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: () => void;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const pathname = usePathname();
  const lng = params?.lng ?? "es";

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label={t("dashboard.nav.close")}
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
        />
      )}

      <aside
        aria-label={t("dashboard.nav.label")}
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-surface border-r border-border transition-transform duration-200 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-border">
          <p className="text-primary font-semibold tracking-tight">
            {t("dashboard.nav.brand")}
          </p>
          <button
            type="button"
            aria-label={t("dashboard.nav.close")}
            onClick={onClose}
            className="md:hidden text-muted hover:text-primary text-xl leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded-lg px-1"
          >
            ×
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {SECTIONS.map((section) => {
              const href = `/${lng}/${section.segment}`;
              const active =
                pathname === href ||
                (section.segment !== "dashboard" &&
                  pathname.startsWith(`${href}/`));

              return (
                <li key={section.segment}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 ${
                      active
                        ? "bg-yellow/10 text-yellow font-medium"
                        : "text-muted hover:bg-raised hover:text-primary"
                    }`}
                  >
                    {section.icon}
                    <span className="truncate">{t(section.labelKey)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}
