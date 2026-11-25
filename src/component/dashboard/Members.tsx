"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useId, useState } from "react";
import CustomSelect from "@/component/ui/CustomSelect";
import { useT } from "@/lib/i18n/useT";
import type { MemberRow } from "./view";

const ALL = "all";

function distinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) =>
    left.localeCompare(right),
  );
}

/** Members list: search, group filter and what each member holds today. */
export default function Members({ rows }: { rows: MemberRow[] | null }) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();

  const [group, setGroup] = useState(ALL);
  const [search, setSearch] = useState("");

  const available = rows ?? [];
  const groupOptions = [
    { value: ALL, label: t("dashboard.membersPage.filters.allGroups") },
    ...distinct(available.map((row) => row.group)).map((value) => ({
      value,
      label: value,
    })),
  ];

  const needle = search.trim().toLowerCase();
  const filtered = available.filter((row) => {
    if (group !== ALL && row.group !== group) return false;
    if (!needle) return true;

    return (
      row.name.toLowerCase().includes(needle) ||
      row.tags.some((tag) => tag.toLowerCase().includes(needle)) ||
      row.playedInstrumentTypes.some((type) =>
        type.toLowerCase().includes(needle),
      )
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">
          {t("dashboard.membersPage.title")}
        </h1>
        <p className="text-muted text-sm mt-1">
          {t("dashboard.membersPage.subtitle")}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <label htmlFor={searchId} className="sr-only">
            {t("dashboard.membersPage.searchLabel")}
          </label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("dashboard.membersPage.search")}
            className="w-full sm:w-64 rounded-xl border border-border bg-raised px-3 py-2.5 text-sm text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50"
          />
        </div>
        <CustomSelect
          value={group}
          onChange={setGroup}
          options={groupOptions}
          placeholder={t("dashboard.membersPage.filters.group")}
          className="sm:w-56"
        />
      </div>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border">
          <p className="text-muted text-xs uppercase tracking-wide">
            {t("dashboard.membersPage.results")}
          </p>
          <p className="text-muted text-sm">
            {t("dashboard.membersPage.count", { count: filtered.length })}
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-5 gap-3 px-5 py-3 text-xs uppercase tracking-wide text-muted border-b border-border">
              <p className="col-span-2">
                {t("dashboard.membersPage.columns.name")}
              </p>
              <p>{t("dashboard.membersPage.columns.group")}</p>
              <p>{t("dashboard.membersPage.columns.instruments")}</p>
              <p>{t("dashboard.membersPage.columns.uniforms")}</p>
            </div>

            {rows === null ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                {t("dashboard.membersPage.unavailable")}
              </p>
            ) : filtered.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                {t("dashboard.membersPage.empty")}
              </p>
            ) : (
              filtered.map((row) => (
                <Link
                  key={row.id}
                  href={`/${lng}/dashboard/members/${row.id}`}
                  className="grid grid-cols-5 gap-3 px-5 py-3 text-sm text-muted border-b border-border/60 last:border-b-0 hover:bg-raised focus-visible:outline-none focus-visible:bg-raised"
                >
                  <p className="col-span-2 truncate text-primary">
                    {row.name}
                    <span className="block text-xs text-muted">
                      {row.federated
                        ? t("dashboard.membersPage.federated")
                        : t("dashboard.membersPage.notFederated")}
                      {row.playedInstrumentTypes.length > 0 &&
                        ` · ${row.playedInstrumentTypes.join(", ")}`}
                    </span>
                  </p>
                  <p className="truncate self-center">{row.group || "—"}</p>
                  <p className="self-center">{row.holds.instruments}</p>
                  <p className="self-center">{row.holds.uniforms}</p>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
