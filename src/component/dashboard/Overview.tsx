"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useT } from "@/lib/i18n/useT";
import type { DashboardSummary } from "./summary";

const PLACEHOLDER = "—";

function formatDate(value: string, lng: string): string {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return value;

  return new Intl.DateTimeFormat(lng, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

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
    <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-blue/10 text-blue">
          {icon}
        </span>
        {badge && (
          <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">
            {badge}
          </span>
        )}
      </div>
      <div>
        <p className="text-muted text-sm">{label}</p>
        <p className="text-primary text-3xl font-light mt-0.5">
          {value ?? PLACEHOLDER}
        </p>
      </div>
    </div>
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
          <h1 className="text-primary text-2xl font-semibold">
            {t("dashboard.title")}
          </h1>
          <p className="text-muted text-sm mt-1">{t("dashboard.subtitle")}</p>
        </div>
        <Link
          href={`/${lng}/dashboard/inventory`}
          className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded"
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

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <h2 className="text-primary text-base font-medium">
            {t("dashboard.recentAssignments")}
          </h2>
          <Link
            href={`/${lng}/dashboard/inventory`}
            className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded"
          >
            {t("dashboard.viewAll")}
          </Link>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-5 gap-3 px-5 py-3 text-xs uppercase tracking-wide text-muted border-b border-border">
              <p>{t("dashboard.columns.musician")}</p>
              <p>{t("dashboard.columns.item")}</p>
              <p>{t("dashboard.columns.date")}</p>
              <p>{t("dashboard.columns.category")}</p>
              <p>{t("dashboard.columns.status")}</p>
            </div>

            {summary === null ? (
              <p className="px-5 py-6 text-center text-sm text-muted">
                {t("dashboard.unavailable")}
              </p>
            ) : summary.assignments.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted">
                {t("dashboard.empty")}
              </p>
            ) : (
              summary.assignments.map((assignment) => (
                <div
                  key={assignment.key}
                  className="grid grid-cols-5 gap-3 px-5 py-3 text-sm text-muted border-b border-border/60 last:border-b-0"
                >
                  <p className="text-primary truncate">{assignment.musician}</p>
                  <p className="truncate">{assignment.item}</p>
                  <p>{formatDate(assignment.assignedAt, lng)}</p>
                  <p className="truncate">{assignment.category}</p>
                  <p className="truncate">{assignment.status}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
