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
import { type MemberActionState, memberAction } from "./member-action";
import type { MemberFormOptions, MemberRow } from "./view";

const ALL = "all";

/** State of the page before the form was submitted. */
const INITIAL_STATE: MemberActionState = { status: "idle" };

function distinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) =>
    left.localeCompare(right),
  );
}

/** Members list: search, group filter and what each member holds today. */
export default function Members({
  rows,
  options,
}: {
  rows: MemberRow[] | null;
  options: MemberFormOptions;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();
  const panelId = useId();
  const panelTitleId = useId();
  const nameId = useId();
  const groupId = useId();
  const phoneId = useId();
  const newButtonRef = useRef<HTMLButtonElement>(null);

  const [group, setGroup] = useState(ALL);
  const [search, setSearch] = useState("");
  const [state, formAction] = useActionState(memberAction, INITIAL_STATE);
  const [creating, setCreating] = useState(false);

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">
            {t("dashboard.membersPage.title")}
          </h1>
          <p className="text-muted text-sm mt-1">
            {t("dashboard.membersPage.subtitle")}
          </p>
        </div>
        <Button
          ref={newButtonRef}
          type="button"
          aria-expanded={creating}
          aria-controls={panelId}
          onClick={() => setCreating((open) => !open)}
        >
          {t("dashboard.forms.member.new")}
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
            {t("dashboard.forms.member.newTitle")}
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

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field id={nameId} label={t("dashboard.forms.member.name")}>
                <TextInput
                  id={nameId}
                  name="fullName"
                  required
                  maxLength={120}
                  placeholder={t("dashboard.forms.member.namePlaceholder")}
                />
              </Field>

              <Field id={groupId} label={t("dashboard.forms.member.group")}>
                <Select
                  id={groupId}
                  name="groupId"
                  required
                  defaultValue=""
                  disabled={options.groups.length === 0}
                >
                  <option value="" disabled>
                    {options.groups.length === 0
                      ? t("dashboard.forms.member.noGroups")
                      : t("dashboard.forms.member.groupPlaceholder")}
                  </option>
                  {options.groups
                    .filter((option) => !option.inactive)
                    .map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                </Select>
              </Field>

              <Field id={phoneId} label={t("dashboard.forms.member.phone")}>
                <TextInput
                  id={phoneId}
                  name="phone"
                  maxLength={40}
                  placeholder={t("dashboard.forms.member.phonePlaceholder")}
                />
              </Field>
            </div>

            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                name="federated"
                value="true"
                className="size-4 rounded border-border accent-green"
              />
              {t("dashboard.forms.member.federated")}
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset className="flex flex-col gap-2">
                <legend className={LABEL_TEXT}>
                  {t("dashboard.forms.member.tags")}
                </legend>
                <Checkboxes
                  name="tagIds"
                  options={options.tags.filter((option) => !option.inactive)}
                  emptyLabel={t("dashboard.forms.member.noTags")}
                />
              </fieldset>

              <fieldset className="flex flex-col gap-2">
                <legend className={LABEL_TEXT}>
                  {t("dashboard.forms.member.played")}
                </legend>
                <Checkboxes
                  name="playedInstrumentTypeIds"
                  options={options.playedInstrumentTypes.filter(
                    (option) => !option.inactive,
                  )}
                  emptyLabel={t("dashboard.forms.member.noPlayed")}
                />
              </fieldset>
            </div>

            <div>
              <SubmitButton
                label={t("dashboard.forms.member.create")}
                pendingLabel={t("dashboard.forms.working")}
              />
            </div>
          </form>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          id={searchId}
          label={t("dashboard.membersPage.searchLabel")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("dashboard.membersPage.search")}
          className="sm:w-64"
        />
        <CustomSelect
          value={group}
          onChange={setGroup}
          options={groupOptions}
          placeholder={t("dashboard.membersPage.filters.group")}
          className="sm:w-56"
        />
      </div>

      <Card className="overflow-hidden">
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
      </Card>
    </div>
  );
}

/** Comparison that ignores blanks and case, so a catalog rename does not drop a current value. */
function normalizeLabel(value: string): string {
  return value.trim().toLowerCase();
}

/** The repeated checkboxes a multi-value member field submits. */
export function Checkboxes({
  name,
  options,
  emptyLabel,
  inactiveSuffix = "",
  selected = [],
}: {
  name: string;
  options: { id: number; label: string; inactive?: boolean }[];
  emptyLabel: string;
  inactiveSuffix?: string;
  selected?: string[];
}) {
  if (options.length === 0) {
    return <p className="text-muted text-sm">{emptyLabel}</p>;
  }

  const chosen = selected.map(normalizeLabel);

  return (
    <div className="flex flex-wrap gap-3">
      {options.map((option) => (
        <label
          key={option.id}
          className="flex items-center gap-2 text-sm text-muted"
        >
          <input
            type="checkbox"
            name={name}
            value={option.id}
            defaultChecked={chosen.includes(normalizeLabel(option.label))}
            className="size-4 rounded border-border accent-green"
          />
          {option.inactive
            ? `${option.label} · ${inactiveSuffix}`
            : option.label}
        </label>
      ))}
    </div>
  );
}
