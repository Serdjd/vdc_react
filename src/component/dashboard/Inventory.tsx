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
  TextInput,
} from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import TagEditor from "@/component/ui/TagEditor";
import { StatusTag } from "@/component/ui/tag";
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

/** Order of the list: every key carries its own stable tie-break. */
type SortKey = "name-asc" | "name-desc" | "category-asc" | "status-asc";

const ALL = "all";

const FAMILIES: FamilyFilter[] = ["all", "instrument", "uniform"];

const KINDS: Kind[] = ["instrument", "uniform"];

const DEFAULT_SORT: SortKey = "name-asc";

const SORTS: SortKey[] = [
  "name-asc",
  "name-desc",
  "category-asc",
  "status-asc",
];

const SORT_LABELS: Record<SortKey, string> = {
  "name-asc": "dashboard.inventory.sort.nameAsc",
  "name-desc": "dashboard.inventory.sort.nameDesc",
  "category-asc": "dashboard.inventory.sort.categoryAsc",
  "status-asc": "dashboard.inventory.sort.statusAsc",
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right);
}

/** The comparator of a sort key, with a stable tie-break so equal values keep a fixed order. */
function compareRows(
  sort: SortKey,
): (left: InventoryRow, right: InventoryRow) => number {
  return (left, right) => {
    switch (sort) {
      case "name-desc":
        return (
          compareText(right.name, left.name) ||
          compareText(left.code, right.code)
        );
      case "category-asc":
        return (
          compareText(left.category, right.category) ||
          compareText(left.name, right.name) ||
          compareText(left.code, right.code)
        );
      case "status-asc":
        return (
          compareText(left.status, right.status) ||
          compareText(left.name, right.name) ||
          compareText(left.code, right.code)
        );
      default:
        return (
          compareText(left.name, right.name) ||
          compareText(left.code, right.code)
        );
    }
  };
}

/** Whether a row matches the normalized search text: name, code, holder, category, location, tags. */
function matchesSearch(row: InventoryRow, needle: string): boolean {
  return (
    row.name.toLowerCase().includes(needle) ||
    row.code.toLowerCase().includes(needle) ||
    (row.holder ?? "").toLowerCase().includes(needle) ||
    row.category.toLowerCase().includes(needle) ||
    (row.location ?? "").toLowerCase().includes(needle) ||
    row.tags.some((tag) => tag.toLowerCase().includes(needle))
  );
}

/** State of the page before any form was submitted. */
const INITIAL_STATE: ItemActionState = { status: "idle" };

/** The header cell shared by every column of the desktop table. */
const TH =
  "px-5 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2";

function distinct(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => !!value))].sort(
    (left, right) => left.localeCompare(right),
  );
}

/** Family a backend category belongs to. */
function kindOfCategory(type: "INSTRUMENT" | "UNIFORM"): Kind {
  return type === "INSTRUMENT" ? "instrument" : "uniform";
}

/** The one line of context a row carries below md, where the table columns cannot fit. */
function rowContext(row: InventoryRow): string {
  return [row.code, row.category, row.location, row.holder]
    .filter((part): part is string => !!part)
    .join(" · ");
}

function Chevron() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="m8 5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Inventory list: search, family tabs and status filter over the rows the page already read. */
export default function Inventory({
  rows,
  options,
}: {
  rows: InventoryRow[] | null;
  options: ItemFormOptions;
}) {
  const { t } = useT("app");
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
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT);
  const [state, formAction, pending] = useActionState(
    itemAction,
    INITIAL_STATE,
  );
  const [creating, setCreating] = useState(false);
  const [kind, setKind] = useState<Kind>("instrument");
  // A new submission clears whatever the previous one left behind, and only the create form
  // (the one this page owns) reads its confirmation or its error.
  const feedback = !pending && state.scope === "create" ? state : INITIAL_STATE;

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
  const filtered = available
    .filter((row) => {
      if (family !== ALL && row.type !== family) return false;
      if (status !== ALL && row.status !== status) return false;
      if (!needle) return true;

      return matchesSearch(row, needle);
    })
    .sort(compareRows(sort));

  const filtersActive =
    search.trim() !== "" || status !== ALL || sort !== DEFAULT_SORT;
  const sortOptions = SORTS.map((key) => ({
    value: key,
    label: t(SORT_LABELS[key]),
  }));

  function clearFilters() {
    setSearch("");
    setStatus(ALL);
    setSort(DEFAULT_SORT);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-ink text-2xl font-semibold">
            {t("dashboard.inventory.title")}
          </h1>
          <p className="text-ink-2 text-sm mt-1">
            {t("dashboard.inventory.subtitle")}
          </p>
        </div>
        {/* The primary action sits under the title below sm, where the thumb reaches it. */}
        <Button
          ref={newButtonRef}
          type="button"
          aria-expanded={creating}
          aria-controls={panelId}
          onClick={() => setCreating((open) => !open)}
          className="w-full sm:w-auto"
        >
          {t("dashboard.forms.item.new")}
        </Button>
      </div>

      {creating && (
        <Card
          as="section"
          id={panelId}
          aria-labelledby={panelTitleId}
          className="flex flex-col gap-4 p-4 sm:p-5"
        >
          <h2 id={panelTitleId} className="text-ink text-base font-medium">
            {t("dashboard.forms.item.newTitle")}
          </h2>

          <ErrorBanner
            message={
              feedback.status === "error"
                ? t(`dashboard.forms.errors.${feedback.code ?? "unknown"}`)
                : null
            }
            detail={feedback.detail}
          />
          <StatusLine
            message={
              feedback.status === "success" ? t("dashboard.forms.saved") : null
            }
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
                    className={`cursor-pointer rounded-field border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-green ${
                      kind === option
                        ? "border-green bg-green-soft text-green"
                        : "border-border-strong text-ink-2 hover:text-ink"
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
                <CustomSelect
                  id={categoryId}
                  name="categoryId"
                  label={t("dashboard.forms.item.category")}
                  placeholder={t("dashboard.forms.item.categoryPlaceholder")}
                  noOptionsLabel={t("dashboard.forms.item.noCategories")}
                  required
                  requiredMessage={t(
                    "dashboard.forms.item.categoryPlaceholder",
                  )}
                  defaultValue=""
                  key={kind}
                  disabled={categories.length === 0}
                  options={categories.map((category) => ({
                    value: String(category.id),
                    label: optionLabel(category, t("dashboard.forms.inactive")),
                  }))}
                />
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
                <CustomSelect
                  id={locationId}
                  name="locationId"
                  label={t("dashboard.forms.item.location")}
                  placeholder={t("dashboard.forms.item.noLocation")}
                  defaultValue=""
                  disabled={options.locations.length === 0}
                  options={[
                    { value: "", label: t("dashboard.forms.item.noLocation") },
                    ...options.locations
                      .filter((location) => !location.inactive)
                      .map((location) => ({
                        value: String(location.id),
                        label: optionLabel(
                          location,
                          t("dashboard.forms.inactive"),
                        ),
                      })),
                  ]}
                />
              </Field>
            </div>

            <TagEditor
              name="tagIds"
              label={t("dashboard.forms.tags")}
              addLabel={t("dashboard.forms.addTag")}
              removeLabel={(tagName) =>
                t("dashboard.forms.removeTagLabel", { name: tagName })
              }
              emptyCatalogLabel={t("dashboard.forms.tagsCatalogEmpty")}
              options={options.tags
                .filter((option) => !option.inactive)
                .map((option) => ({ id: option.id, name: option.label }))}
              defaultSelected={[]}
            />

            <SubmitButton
              label={t("dashboard.forms.item.create")}
              pendingLabel={t("dashboard.forms.working")}
              className="w-full sm:w-auto sm:self-start"
            />
          </form>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {/* Filters stay one scrollable row on a phone instead of wrapping into a block. */}
        <fieldset
          aria-label={t("dashboard.inventory.tabsLabel")}
          className="flex min-w-0 flex-nowrap gap-2 overflow-x-auto"
        >
          {FAMILIES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={family === option}
              onClick={() => setFamily(option)}
              className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green ${
                family === option
                  ? "border-green bg-green text-white"
                  : "border-border-strong bg-surface text-ink-2 hover:border-green hover:text-green"
              }`}
            >
              {t(`dashboard.inventory.tabs.${option}`)}
            </button>
          ))}
        </fieldset>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <SearchField
            id={searchId}
            label={t("dashboard.inventory.searchLabel")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("dashboard.inventory.search")}
            className="w-full sm:w-64"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <CustomSelect
              value={status}
              onChange={setStatus}
              label={t("dashboard.inventory.filters.status")}
              options={statusOptions}
              placeholder={t("dashboard.inventory.filters.status")}
              className="w-full sm:w-48"
            />
            <CustomSelect
              value={sort}
              onChange={(value) => setSort(value as SortKey)}
              label={t("dashboard.inventory.sort.label")}
              options={sortOptions}
              placeholder={t("dashboard.inventory.sort.label")}
              className="w-full sm:w-48"
            />
            {filtersActive && (
              <Button
                type="button"
                onClick={clearFilters}
                className="w-full sm:w-auto"
              >
                {t("dashboard.inventory.clearFilters")}
              </Button>
            )}
          </div>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border sm:px-5">
          <p className={LABEL_TEXT}>{t("dashboard.inventory.results")}</p>
          <p className="text-ink-2 text-sm tabular-nums">
            {t("dashboard.inventory.count", { count: filtered.length })}
          </p>
        </div>

        {rows === null ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.inventory.unavailable")}
          </p>
        ) : rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.inventory.emptyAll")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.inventory.empty")}
          </p>
        ) : (
          <>
            {/* Below md the six columns would need a sideways scroll: each item becomes one
                navigable row with its name, its context and its status word. */}
            <ul className="divide-y divide-border lg:hidden">
              {filtered.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/${lng}/dashboard/inventory/${row.id}`}
                    className="hover:bg-canvas flex min-h-16 items-center gap-3 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-ink truncate text-[15px] font-medium">
                        {row.name}
                      </span>
                      <span className="text-ink-2 truncate text-xs">
                        {rowContext(row)}
                      </span>
                    </span>
                    <StatusTag label={row.status} />
                    <span className="text-ink-2/60">
                      <Chevron />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-sm lg:table">
              <thead>
                <tr className="border-b border-border bg-canvas">
                  <th scope="col" className={TH}>
                    {t("dashboard.inventory.columns.name")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.inventory.columns.location")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.inventory.columns.holder")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.inventory.columns.status")}
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    {t("dashboard.inventory.columns.code")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-canvas relative border-b border-border last:border-b-0"
                  >
                    <td className="px-5 py-3 align-middle">
                      {/* The link stretches over the whole row, so the row is the target. */}
                      <Link
                        href={`/${lng}/dashboard/inventory/${row.id}`}
                        className="text-ink rounded font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-green"
                      >
                        {row.name}
                        <span className="text-ink-2 block text-xs font-normal">
                          {row.category}
                        </span>
                      </Link>
                    </td>
                    <td className="text-ink-2 px-5 py-3 align-middle">
                      {row.location ?? "—"}
                    </td>
                    <td className="text-ink-2 px-5 py-3 align-middle">
                      {row.holder ?? "—"}
                      {row.holder && row.holderSince && (
                        <span className="block text-xs">
                          {formatDate(row.holderSince, lng)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 align-middle">
                      <StatusTag label={row.status} />
                    </td>
                    <td className="text-ink-2 px-5 py-3 text-right align-middle font-mono text-xs tabular-nums">
                      {row.code}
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
