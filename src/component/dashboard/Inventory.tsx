"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import {
  Field,
  LABEL_TEXT,
  SearchField,
  Select,
  TextInput,
} from "@/component/ui/field";
import { useT } from "@/lib/i18n/useT";
import { type ItemActionState, itemAction } from "./item-action";
import {
  formatDate,
  type InventoryRow,
  type ItemFormOptions,
  optionLabel,
} from "./view";

type FamilyFilter = "all" | "instrument" | "uniform";

/** Family of the item the new-item panel is filling. */
type Kind = "instrument" | "uniform";

const ALL = "all";

const FAMILIES: FamilyFilter[] = ["all", "instrument", "uniform"];

const KINDS: Kind[] = ["instrument", "uniform"];

/** State of the page before any form was submitted. */
const INITIAL_STATE: ItemActionState = { status: "idle" };

function distinct(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => !!value))].sort(
    (left, right) => left.localeCompare(right),
  );
}

/** Family a backend category belongs to. */
function kindOfCategory(type: "INSTRUMENT" | "UNIFORM"): Kind {
  return type === "INSTRUMENT" ? "instrument" : "uniform";
}

/** Inventory list: search, family tabs and status filter over the rows the page already read. */
export default function Inventory({
  rows,
  options,
}: {
  rows: InventoryRow[] | null;
  options: ItemFormOptions;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();
  const panelId = useId();
  const panelTitleId = useId();
  const nameId = useId();
  const categoryId = useId();
  const brandId = useId();
  const sizeId = useId();
  const locationId = useId();
  const newButtonRef = useRef<HTMLButtonElement>(null);

  const [family, setFamily] = useState<FamilyFilter>(ALL);
  const [status, setStatus] = useState(ALL);
  const [search, setSearch] = useState("");
  const [state, formAction] = useActionState(itemAction, INITIAL_STATE);
  const [creating, setCreating] = useState(false);
  const [kind, setKind] = useState<Kind>("instrument");

  useEffect(() => {
    if (!creating) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      setCreating(false);
      newButtonRef.current?.focus();
    }

    document.addEventListener("keydown", closeOnEscape);

    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [creating]);

  const available = rows ?? [];
  const statusOptions = [
    { value: ALL, label: t("dashboard.inventory.filters.all") },
    ...distinct(available.map((row) => row.status)).map((value) => ({
      value,
      label: value,
    })),
  ];

  // A new item can only be created in an active category and placed in an active location.
  const categories = options.categories.filter(
    (category) => !category.inactive && kindOfCategory(category.type) === kind,
  );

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">
            {t("dashboard.inventory.title")}
          </h1>
          <p className="text-muted text-sm mt-1">
            {t("dashboard.inventory.subtitle")}
          </p>
        </div>
        <Button
          ref={newButtonRef}
          type="button"
          aria-expanded={creating}
          aria-controls={panelId}
          onClick={() => setCreating((open) => !open)}
        >
          {t("dashboard.forms.item.new")}
        </Button>
      </div>

      {creating && (
        <Card
          as="section"
          id={panelId}
          aria-labelledby={panelTitleId}
          className="flex flex-col gap-4 p-5"
        >
          <h2 id={panelTitleId} className="text-primary text-base font-medium">
            {t("dashboard.forms.item.newTitle")}
          </h2>

          <ErrorBanner
            message={
              state.status === "error"
                ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
                : null
            }
            detail={state.detail}
          />

          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="operation" value="create" />
            <input type="hidden" name="lng" value={lng} />

            <fieldset className="flex flex-col gap-2">
              <legend className={LABEL_TEXT}>
                {t("dashboard.forms.item.kindLabel")}
              </legend>
              <div className="flex gap-2">
                {KINDS.map((option) => (
                  <label
                    key={option}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-yellow/50 ${
                      kind === option
                        ? "border-yellow bg-yellow/10 text-yellow"
                        : "border-border text-muted hover:text-primary"
                    }`}
                  >
                    <input
                      type="radio"
                      name="kind"
                      value={option}
                      checked={kind === option}
                      onChange={() => setKind(option)}
                      className="sr-only"
                    />
                    {t(`dashboard.forms.item.kind.${option}`)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field id={nameId} label={t("dashboard.forms.item.name")}>
                <TextInput
                  id={nameId}
                  name="name"
                  required
                  maxLength={120}
                  placeholder={t("dashboard.forms.item.namePlaceholder")}
                />
              </Field>

              <Field id={categoryId} label={t("dashboard.forms.item.category")}>
                <Select
                  id={categoryId}
                  name="categoryId"
                  required
                  defaultValue=""
                  key={kind}
                  disabled={categories.length === 0}
                >
                  <option value="" disabled>
                    {categories.length === 0
                      ? t("dashboard.forms.item.noCategories")
                      : t("dashboard.forms.item.categoryPlaceholder")}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {optionLabel(category, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </Select>
              </Field>

              {kind === "uniform" ? (
                <Field id={sizeId} label={t("dashboard.forms.item.size")}>
                  <TextInput
                    id={sizeId}
                    name="size"
                    required
                    maxLength={32}
                    placeholder={t("dashboard.forms.item.sizePlaceholder")}
                  />
                </Field>
              ) : (
                <Field id={brandId} label={t("dashboard.forms.item.brand")}>
                  <TextInput
                    id={brandId}
                    name="brand"
                    maxLength={120}
                    placeholder={t("dashboard.forms.item.brandPlaceholder")}
                  />
                </Field>
              )}

              <Field id={locationId} label={t("dashboard.forms.item.location")}>
                <Select
                  id={locationId}
                  name="locationId"
                  defaultValue=""
                  disabled={options.locations.length === 0}
                >
                  <option value="">
                    {t("dashboard.forms.item.noLocation")}
                  </option>
                  {options.locations
                    .filter((location) => !location.inactive)
                    .map((location) => (
                      <option key={location.id} value={location.id}>
                        {optionLabel(location, t("dashboard.forms.inactive"))}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>

            <div className="flex items-center gap-3">
              <SubmitButton
                label={t("dashboard.forms.item.create")}
                pendingLabel={t("dashboard.forms.working")}
              />
            </div>
          </form>
        </Card>
      )}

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
          <SearchField
            id={searchId}
            label={t("dashboard.inventory.searchLabel")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("dashboard.inventory.search")}
            className="sm:w-64"
          />
          <CustomSelect
            value={status}
            onChange={setStatus}
            options={statusOptions}
            placeholder={t("dashboard.inventory.filters.status")}
            className="sm:w-48"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border">
          <p className="text-muted text-xs uppercase tracking-wide">
            {t("dashboard.inventory.results")}
          </p>
          <p className="text-muted text-sm">
            {t("dashboard.inventory.count", { count: filtered.length })}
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
      </Card>
    </div>
  );
}
