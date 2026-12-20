"use client";

import { Card } from "@/component/ui/card";
import { useT } from "@/lib/i18n/useT";
import type { ProfileAttendanceView } from "./view";

/** What the statistics paint when there is nothing to divide. */
const NONE = "—";

/** The year the statistics card paints: the most recent one the backend reported. */
function latestAttendance(
  entries: ProfileAttendanceView[],
): ProfileAttendanceView | null {
  let latest: ProfileAttendanceView | null = null;

  for (const entry of entries) {
    if (latest === null || entry.year > latest.year) latest = entry;
  }

  return latest;
}

/**
 * The rehearsal attendance card: the latest year's percentage, attended/convoked count and progress
 * bar, shared by the profile and the member detail so both paint the same figures.
 *
 * The copy is the profile's; each screen brings its own heading, and the member detail hides the
 * whole card when the profile read failed.
 */
export default function AttendanceCard({
  attendance,
}: {
  attendance: ProfileAttendanceView[];
}) {
  const { t } = useT("app");
  const latest = latestAttendance(attendance);
  const convoked = latest?.convoked ?? 0;
  const attended = latest?.attended ?? 0;
  const percentage = convoked > 0 ? Math.round((attended / convoked) * 100) : 0;

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      {latest === null ? (
        <p className="text-ink-2 text-sm">
          {t("dashboard.profile.noAttendance")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-ink text-sm font-medium">
              {t("dashboard.profile.rehearsals")}
              <span className="text-ink-2 ml-2 text-xs font-normal tabular-nums">
                {latest.year}
              </span>
            </h3>
            <p className="text-ink text-sm font-semibold tabular-nums">
              {convoked > 0
                ? t("dashboard.profile.attendancePercentage", {
                    value: percentage,
                  })
                : NONE}
            </p>
          </div>

          <div
            role="progressbar"
            aria-label={t("dashboard.profile.attendanceLabel")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage}
            className="h-2 w-full overflow-hidden rounded-full bg-green-soft"
          >
            <div
              className="h-full rounded-full bg-green"
              style={{ width: `${percentage}%` }}
            />
          </div>

          <p className="text-ink-2 text-sm tabular-nums">
            {t("dashboard.profile.rehearsalCount", { attended, convoked })}
          </p>
        </>
      )}
    </Card>
  );
}
