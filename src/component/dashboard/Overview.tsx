"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Card } from "@/component/ui/card";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import type { DashboardSummary } from "./summary";
import { formatDate } from "./view";

const PLACEHOLDER = "—";

/** The header cell shared by every column of the recent-assignments table. */
const TH =
  "px-5 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2";

function StatCard({
  icon,
  badge,
  label,
  value,
}: {
  icon: React.ReactNode;
  badge?: string;
  label: string;
  value?: number;
}) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-field bg-green-soft text-green">
          {icon}
        </span>
        {badge && <Tag>{badge}</Tag>}
      </div>
      <div>
        <p className="text-ink-2 text-sm">{label}</p>
        <p className="text-ink mt-0.5 text-3xl font-light tabular-nums">
          {value ?? PLACEHOLDER}
        </p>
      </div>
    </Card>
  );
}

function Glyph({ path }: { path: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

/** Overview: the three totals of the inventory plus the most recent assignments. */
export default function Overview({
  summary,
}: {
  summary: DashboardSummary | null;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-ink text-2xl font-semibold">
            {t("dashboard.title")}
          </h1>
          <p className="text-ink-2 text-sm mt-1">{t("dashboard.subtitle")}</p>
        </div>
        <Link
          href={`/${lng}/dashboard/inventory`}
          className="text-green rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
        >
          {t("dashboard.viewAll")}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={<Glyph path="M9 18V5l10-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0" />}
          badge={
            summary
              ? t("dashboard.assigned", { value: summary.instruments.assigned })
              : undefined
          }
          label={t("dashboard.instruments")}
          value={summary?.instruments.total}
        />
        <StatCard
          icon={<Glyph path="M8 4l4 2 4-2 3 5-3 2v9H8v-9L5 9z" />}
          badge={
            summary
              ? t("dashboard.assigned", { value: summary.uniforms.assigned })
              : undefined
          }
          label={t("dashboard.uniforms")}
          value={summary?.uniforms.total}
        />
        <StatCard
          icon={
            <Glyph path="M16 21v-2a4 4 0 00-8 0v2M12 11a4 4 0 100-8 4 4 0 000 8" />
          }
          badge={
            summary
              ? t("dashboard.federated", { value: summary.members.federated })
              : undefined
          }
          label={t("dashboard.members")}
          value={summary?.members.total}
        />
      </div>

      <Card as="section" className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-border sm:px-5">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.recentAssignments")}
          </h2>
          <Link
            href={`/${lng}/dashboard/inventory`}
            className="text-green rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
          >
            {t("dashboard.viewAll")}
          </Link>
        </div>

        {summary === null ? (
          <p className="px-4 py-6 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.unavailable")}
          </p>
        ) : summary.assignments.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.empty")}
          </p>
        ) : (
          <>
            {/* Below md the five columns would need a sideways scroll, so each assignment
                becomes a row: what was assigned, to whom, and the status with its word. */}
            <ul className="divide-y divide-border md:hidden">
              {summary.assignments.map((assignment) => (
                <li
                  key={assignment.key}
                  className="flex min-h-16 flex-col justify-center gap-1 px-4 py-3"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-ink min-w-0 truncate text-[15px] font-medium">
                      {assignment.item}
                    </p>
                    <StatusTag label={assignment.status} />
                  </div>
                  <p className="text-ink-2 truncate text-xs">
                    {[
                      assignment.musician,
                      assignment.category,
                      formatDate(assignment.assignedAt, lng),
                    ].join(" · ")}
                  </p>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-border bg-canvas">
                  <th scope="col" className={TH}>
                    {t("dashboard.columns.musician")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.columns.item")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.columns.date")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.columns.category")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.columns.status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.assignments.map((assignment) => (
                  <tr
                    key={assignment.key}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="text-ink px-5 py-3 font-medium">
                      {assignment.musician}
                    </td>
                    <td className="text-ink-2 px-5 py-3">{assignment.item}</td>
                    <td className="text-ink-2 px-5 py-3 whitespace-nowrap tabular-nums">
                      {formatDate(assignment.assignedAt, lng)}
                    </td>
                    <td className="text-ink-2 px-5 py-3">
                      {assignment.category}
                    </td>
                    <td className="px-5 py-3">
                      <StatusTag label={assignment.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>
    </div>
  );
}
