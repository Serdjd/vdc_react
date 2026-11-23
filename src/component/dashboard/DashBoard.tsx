"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useT } from "@/lib/i18n/useT";
import Logout from "./Logout";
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
  badge,
  label,
  value,
}: {
  badge?: string;
  label: string;
  value?: number;
}) {
  return (
    <div className="p-6 bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2">
      <div className="w-full flex justify-between items-center">
        <div className="size-12 p-4 rounded-lg bg-[#137fec]/10">
          <Image
            src="/icons/music_note_24dp.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
          />
        </div>
        {badge && (
          <p className="text-base/5 font-extralight bg-[#1E293B] text-[#94A3B8] px-2 py-0.5 rounded-full">
            {badge}
          </p>
        )}
      </div>
      <p className="text-[#94A3B8] text-lg font-extralight mt-4">{label}</p>
      <p className="text-white text-3xl font-extralight mt-1">
        {value ?? PLACEHOLDER}
      </p>
    </div>
  );
}

export default function DashBoard({
  userName,
  summary,
}: {
  userName?: string;
  summary: DashboardSummary | null;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";

  return (
    <div className="w-screen h-screen flex-col items-center justify-center bg-[#101922]/80">
      <div className="ml-[30%] p-8 gap-8 flex flex-col">
        {/* title */}
        <div className="w-full flex justify-between items-start">
          <div>
            <h1 className="text-white text-3xl font-extralight">
              {t("dashboard.title")}
            </h1>
            <p className="text-[#94A3B8] text-base font-extralight">
              {t("dashboard.subtitle")}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {userName && (
              <p className="text-white text-sm font-extralight">{userName}</p>
            )}
            <Logout />
          </div>
        </div>
        {/* stadistics */}
        <div className="grid grid-cols-3 gap-6">
          <StatCard
            badge={
              summary
                ? t("dashboard.assigned", {
                    value: summary.instruments.assigned,
                  })
                : undefined
            }
            label={t("dashboard.instruments")}
            value={summary?.instruments.total}
          />
          <StatCard
            badge={
              summary
                ? t("dashboard.assigned", { value: summary.uniforms.assigned })
                : undefined
            }
            label={t("dashboard.uniforms")}
            value={summary?.uniforms.total}
          />
          <StatCard
            badge={
              summary
                ? t("dashboard.federated", { value: summary.members.federated })
                : undefined
            }
            label={t("dashboard.members")}
            value={summary?.members.total}
          />
        </div>
        {/* table */}
        <div className="bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2 flex flex-col font-extralight divide-y-2 divide-[#1E293B]">
          <div className="flex justify-between items-center px-6 py-4">
            <p className="text-[#94A3B8] text-lg ">
              {t("dashboard.recentAssignments")}
            </p>
            <p className="text-[#137FEC] text-sm">{t("dashboard.viewAll")}</p>
          </div>
          <div className="grid auto-cols-fr grid-flow-col bg-[#1E293B]/50 text-sm text-center tracking-wide text-[#94A3B8] px-6 py-4">
            <p>{t("dashboard.columns.musician")}</p>
            <p>{t("dashboard.columns.item")}</p>
            <p>{t("dashboard.columns.date")}</p>
            <p>{t("dashboard.columns.category")}</p>
            <p>{t("dashboard.columns.status")}</p>
          </div>
          {summary === null ? (
            <div className="px-6 py-4 text-center text-sm text-[#94A3B8]">
              {t("dashboard.unavailable")}
            </div>
          ) : summary.assignments.length === 0 ? (
            <div className="px-6 py-4 text-center text-sm text-[#94A3B8]">
              {t("dashboard.empty")}
            </div>
          ) : (
            summary.assignments.map((assignment) => (
              <div
                key={assignment.key}
                className="grid auto-cols-fr grid-flow-col text-sm text-center tracking-wide text-[#94A3B8] px-6 py-4"
              >
                <p className="text-white">{assignment.musician}</p>
                <p>{assignment.item}</p>
                <p>{formatDate(assignment.assignedAt, lng)}</p>
                <p>{assignment.category}</p>
                <p>{assignment.status}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
