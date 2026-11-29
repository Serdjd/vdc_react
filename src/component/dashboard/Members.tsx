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
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type MemberActionState, memberAction } from "./member-action";
import type { MemberFormOptions, MemberRow } from "./view";

const ALL = "all";

/** State of the page before the form was submitted. */
const INITIAL_STATE: MemberActionState = { status: "idle" };

/** The header cell shared by every column of the desktop table. */
const TH =
  "px-5 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2";

function distinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) =>
    left.localeCompare(right),
  );
}

/** The one line under a member's name: their group and the instruments they play. */
function contextOf(row: MemberRow): string {
  const parts = [row.group, row.playedInstrumentTypes.join(", ")].filter(
    Boolean,
  );

  return parts.length > 0 ? parts.join(" · ") : "—";
}

/** The affordance of a mobile row: it navigates, so it points at the next screen. */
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-ink text-2xl font-semibold">
            {t("dashboard.membersPage.title")}
          </h1>
          <p className="text-ink-2 text-sm mt-1">
            {t("dashboard.membersPage.subtitle")}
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
          {t("dashboard.forms.member.new")}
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

            <label className="flex items-center gap-2 text-sm text-ink-2">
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
          className="w-full sm:w-64"
        />
        <CustomSelect
          value={group}
          onChange={setGroup}
          label={t("dashboard.membersPage.filters.group")}
          options={groupOptions}
          placeholder={t("dashboard.membersPage.filters.group")}
          className="w-full sm:w-56"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border sm:px-5">
          <p className={LABEL_TEXT}>{t("dashboard.membersPage.results")}</p>
          <p className="text-ink-2 text-sm tabular-nums">
            {t("dashboard.membersPage.count", { count: filtered.length })}
          </p>
        </div>

        {rows === null ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.membersPage.unavailable")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.membersPage.empty")}
          </p>
        ) : (
          <>
            {/* Below md the four columns do not fit: each member becomes one navigable row with
                their name, one line of context, their state and what they hold. */}
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/${lng}/dashboard/members/${row.id}`}
                    className="hover:bg-canvas flex min-h-16 items-center gap-3 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-ink truncate text-[15px] font-medium">
                        {row.name}
                      </span>
                      <span className="text-ink-2 truncate text-xs">
                        {contextOf(row)}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <StatusTag
                          label={
                            row.federated
                              ? t("dashboard.membersPage.federated")
                              : t("dashboard.membersPage.notFederated")
                          }
                          tone={row.federated ? "ok" : "neutral"}
                        />
                        <Tag className="tabular-nums">
                          {t("dashboard.member.heldCount", {
                            count: row.holds.instruments + row.holds.uniforms,
                          })}
                        </Tag>
                      </span>
                    </span>
                    <span className="text-ink-2/60">
                      <Chevron />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-border bg-canvas">
                  <th scope="col" className={TH}>
                    {t("dashboard.membersPage.columns.name")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("dashboard.membersPage.columns.group")}
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    {t("dashboard.membersPage.columns.instruments")}
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    {t("dashboard.membersPage.columns.uniforms")}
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
                        href={`/${lng}/dashboard/members/${row.id}`}
                        className="text-ink rounded font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-green"
                      >
                        {row.name}
                        <span className="text-ink-2 block text-xs font-normal">
                          {row.federated
                            ? t("dashboard.membersPage.federated")
                            : t("dashboard.membersPage.notFederated")}
                          {row.playedInstrumentTypes.length > 0 &&
                            ` · ${row.playedInstrumentTypes.join(", ")}`}
                        </span>
                      </Link>
                    </td>
                    <td className="text-ink-2 px-5 py-3 align-middle">
                      {row.group || "—"}
                    </td>
                    <td className="text-ink-2 px-5 py-3 text-right align-middle tabular-nums">
                      {row.holds.instruments}
                    </td>
                    <td className="text-ink-2 px-5 py-3 text-right align-middle tabular-nums">
                      {row.holds.uniforms}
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
    return <p className="text-ink-2 text-sm">{emptyLabel}</p>;
  }

  const chosen = selected.map(normalizeLabel);

  return (
    <div className="flex flex-wrap gap-3">
      {options.map((option) => (
        <label
          key={option.id}
          className="flex items-center gap-2 text-sm text-ink-2"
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
