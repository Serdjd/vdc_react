"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/useT";

interface Section {
  /** Path after the locale segment. */
  segment: string;
  labelKey: string;
  icon: React.ReactNode;
  /** The destination is shown only to ADMIN and GROUP_LEADER. */
  managerOnly?: boolean;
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
 * The six entries of the dashboard.
 *
 * The overview is an exact match because every other section lives under it; the rest also match
 * their detail pages, so `/dashboard/inventory/12` keeps `Inventario` selected. Invitations is
 * filtered out unless the session may manage them (ADMIN or GROUP_LEADER).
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
    segment: "dashboard/rehearsals",
    labelKey: "dashboard.nav.rehearsals",
    icon: (
      <Icon path="M6 5.4h12a2.4 2.4 0 012.4 2.4v12a2.4 2.4 0 01-2.4 2.4H6a2.4 2.4 0 01-2.4-2.4V7.8A2.4 2.4 0 016 5.4zM3.6 9.6h16.8M8.4 3.6v3.6M15.6 3.6v3.6" />
    ),
  },
  {
    segment: "dashboard/members",
    labelKey: "dashboard.nav.members",
    icon: (
      <Icon path="M16 21v-2a4 4 0 00-8 0v2M12 11a4 4 0 100-8 4 4 0 000 8" />
    ),
  },
  {
    segment: "dashboard/invitations",
    labelKey: "dashboard.nav.invitations",
    icon: <Icon path="M4 6h16v12H4zM4 6l8 7 8-7" />,
    managerOnly: true,
  },
  {
    segment: "dashboard/settings",
    labelKey: "dashboard.nav.settings",
    icon: (
      <Icon path="M12 15a3 3 0 100-6 3 3 0 000 6M4 12h2m12 0h2M12 4v2m0 12v2" />
    ),
  },
];

/** Destination classes for both shapes: paper only, the active one filled green (S3, S4). */
const ITEM_BASE =
  "font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green";
const ITEM_IDLE = "text-ink-2 hover:bg-green-soft hover:text-green";
const ITEM_ACTIVE = "bg-green font-semibold text-white";
const RAIL_ITEM = `flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm ${ITEM_BASE}`;
const PILL_ITEM = `flex min-h-11 items-center whitespace-nowrap rounded-full px-3.5 text-sm ${ITEM_BASE}`;

/**
 * Locale, current path and the resolved state of every destination, so the rail and the mobile
 * row cannot drift apart and both mark the active location the same way.
 */
function useDestinations(canManageInvitations = false) {
  const params = useParams<{ lng?: string }>();
  const pathname = usePathname();
  const lng = params?.lng ?? "es";

  return SECTIONS.filter(
    (section) => !section.managerOnly || canManageInvitations,
  ).map((section) => {
    const href = `/${lng}/${section.segment}`;
    const active =
      pathname === href ||
      (section.segment !== "dashboard" && pathname.startsWith(`${href}/`));

    return { ...section, href, active };
  });
}

/**
 * The desktop rail: a 248 px white column that replaces the old drawer, so no breakpoint opens or
 * closes navigation. The rail paints the same paper as the content and stretches the whole grid
 * column while its own frame stays put, which keeps the sections reachable on a long page.
 */
export default function Sidebar({
  canManageInvitations = false,
}: {
  canManageInvitations?: boolean;
}) {
  const { t } = useT("app");
  const destinations = useDestinations(canManageInvitations);

  return (
    <aside className="hidden border-r border-border bg-surface md:block">
      <div className="sticky top-0 flex h-screen flex-col overflow-y-auto px-3.5 py-5">
        <div className="flex items-center gap-2 px-1.5">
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

        <nav aria-label={t("dashboard.nav.label")} className="mt-5 flex-1">
          <ul className="flex flex-col gap-0.5">
            {destinations.map((destination) => (
              <li key={destination.segment}>
                <Link
                  href={destination.href}
                  aria-current={destination.active ? "page" : undefined}
                  className={`${RAIL_ITEM} ${
                    destination.active ? ITEM_ACTIVE : ITEM_IDLE
                  }`}
                >
                  {destination.icon}
                  <span className="truncate">{t(destination.labelKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </aside>
  );
}

/**
 * The same destinations as a horizontally scrollable row of labelled pills for the phone, right
 * under the header: the active location is on screen, nothing has to be opened (S2).
 */
export function SectionPills({
  canManageInvitations = false,
}: {
  canManageInvitations?: boolean;
}) {
  const { t } = useT("app");
  const destinations = useDestinations(canManageInvitations);

  return (
    <nav
      aria-label={t("dashboard.nav.label")}
      className="sticky top-16 z-10 border-b border-border bg-surface md:hidden"
    >
      <ul className="flex gap-1 overflow-x-auto px-3 py-2">
        {destinations.map((destination) => (
          <li key={destination.segment} className="shrink-0">
            <Link
              href={destination.href}
              aria-current={destination.active ? "page" : undefined}
              className={`${PILL_ITEM} ${
                destination.active ? ITEM_ACTIVE : ITEM_IDLE
              }`}
            >
              {t(destination.labelKey)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
