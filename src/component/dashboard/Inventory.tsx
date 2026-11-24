"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useId, useState } from "react";
import CustomSelect from "@/component/ui/CustomSelect";
import { useT } from "@/lib/i18n/useT";
import { formatDate, type InventoryRow } from "./view";

type FamilyFilter = "all" | "instrument" | "uniform";

const ALL = "all";

const FAMILIES: FamilyFilter[] = ["all", "instrument", "uniform"];

function distinct(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => !!value))].sort(
    (left, right) => left.localeCompare(right),
  );
}

/** Inventory list: search, family tabs and status filter over the rows the page already read. */
export default function Inventory({ rows }: { rows: InventoryRow[] | null }) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();

  const [family, setFamily] = useState<FamilyFilter>(ALL);
  const [status, setStatus] = useState(ALL);
  const [search, setSearch] = useState("");

  const available = rows ?? [];
  const statusOptions = [
    { value: ALL, label: t("dashboard.inventory.filters.all") },
    ...distinct(available.map((row) => row.status)).map((value) => ({
      value,
      label: value,
    })),
  ];

  const needle = search.trim().toLowerCase();
  const filtered = available.filter((row) => {
    if (family !== ALL && row.type !== family) return false;
    if (status !== ALL && row.status !== status) return false;
    if (!needle) return true;

    return (
      row.name.toLowerCase().includes(needle) ||
      row.code.toLowerCase().includes(needle) ||
      (row.holder ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">
          {t("dashboard.inventory.title")}
        </h1>
        <p className="text-muted text-sm mt-1">
          {t("dashboard.inventory.subtitle")}
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label={t("dashboard.inventory.tabsLabel")}
          className="flex gap-1 rounded-xl border border-border bg-surface p-1"
        >
          {FAMILIES.map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={family === option}
              onClick={() => setFamily(option)}
              className={`rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 ${
                family === option
                  ? "bg-yellow/10 text-yellow font-medium"
                  : "text-muted hover:text-primary"
              }`}
            >
              {t(`dashboard.inventory.tabs.${option}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <label htmlFor={searchId} className="sr-only">
              {t("dashboard.inventory.searchLabel")}
            </label>
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("dashboard.inventory.search")}
              className="w-full sm:w-64 rounded-xl border border-border bg-raised px-3 py-2.5 text-sm text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50"
            />
          </div>
          <CustomSelect
            value={status}
            onChange={setStatus}
            options={statusOptions}
            placeholder={t("dashboard.inventory.filters.status")}
            className="sm:w-48"
          />
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border">
          <p className="text-muted text-xs uppercase tracking-wide">
            {t("dashboard.inventory.results")}
          </p>
          <p className="text-muted text-sm">
            {t("dashboard.inventory.count", { value: filtered.length })}
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-6 gap-3 px-5 py-3 text-xs uppercase tracking-wide text-muted border-b border-border">
              <p>{t("dashboard.inventory.columns.code")}</p>
              <p className="col-span-2">
                {t("dashboard.inventory.columns.name")}
              </p>
              <p>{t("dashboard.inventory.columns.status")}</p>
              <p>{t("dashboard.inventory.columns.location")}</p>
              <p>{t("dashboard.inventory.columns.holder")}</p>
            </div>

            {rows === null ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                {t("dashboard.inventory.unavailable")}
              </p>
            ) : filtered.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                {t("dashboard.inventory.empty")}
              </p>
            ) : (
              filtered.map((row) => (
                <Link
                  key={row.id}
                  href={`/${lng}/dashboard/inventory/${row.id}`}
                  className="grid grid-cols-6 gap-3 px-5 py-3 text-sm text-muted border-b border-border/60 last:border-b-0 hover:bg-raised focus-visible:outline-none focus-visible:bg-raised"
                >
                  <p className="font-mono text-xs text-muted self-center">
                    {row.code}
                  </p>
                  <p className="col-span-2 truncate text-primary">
                    {row.name}
                    <span className="block text-xs text-muted">
                      {row.category}
                    </span>
                  </p>
                  <p className="truncate self-center">{row.status}</p>
                  <p className="truncate self-center">{row.location ?? "—"}</p>
                  <p className="truncate self-center">
                    {row.holder ?? "—"}
                    {row.holder && row.holderSince && (
                      <span className="block text-xs text-muted">
                        {formatDate(row.holderSince, lng)}
                      </span>
                    )}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
