"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useId } from "react";
import { SubmitButton } from "@/component/ui/button";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT, Select, TextInput } from "@/component/ui/field";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { Checkboxes } from "./Members";
import { type MemberActionState, memberAction } from "./member-action";
import {
  formatDate,
  type MemberDetailView,
  type MemberFormOptions,
  type Option,
  optionLabel,
} from "./view";

const NONE = "—";

/** State of the page before the form was submitted. */
const INITIAL_STATE: MemberActionState = { status: "idle" };

/** One read-only field of the member description list. */
function DetailField({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className={LABEL_TEXT}>{label}</dt>
      <dd className="text-ink text-sm">{value || NONE}</dd>
    </div>
  );
}

/** The option whose label is `name`, or `null` when the catalog does not carry it. */
function findOption(options: Option[], name: string): Option | null {
  const needle = name.trim().toLowerCase();

  return (
    options.find((option) => option.label.trim().toLowerCase() === needle) ??
    null
  );
}

/** One member: their profile, the writes it accepts and the items they hold today. */
export default function MemberDetail({
  member,
  options,
}: {
  member: MemberDetailView | null;
  options: MemberFormOptions;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction] = useActionState(memberAction, INITIAL_STATE);

  const nameId = useId();
  const groupId = useId();
  const phoneId = useId();

  if (member === null) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink lng={lng} />
        <Card className="px-5 py-10 text-center">
          <p className="text-ink text-sm">
            {t("dashboard.member.unavailable")}
          </p>
        </Card>
      </div>
    );
  }

  const currentGroup = findOption(options.groups, member.group);

  return (
    <div className="flex flex-col gap-6">
      <BackLink lng={lng} />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <h1 className="text-ink text-2xl font-semibold">{member.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {member.group && <Tag>{member.group}</Tag>}
          <StatusTag
            label={
              member.federated
                ? t("dashboard.membersPage.federated")
                : t("dashboard.membersPage.notFederated")
            }
            tone={member.federated ? "ok" : "neutral"}
          />
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <DetailField
            label={t("dashboard.member.fields.group")}
            value={member.group}
          />
          <DetailField
            label={t("dashboard.member.fields.phone")}
            value={member.phone}
          />
          <DetailField
            label={t("dashboard.member.fields.played")}
            value={member.playedInstrumentTypes.join(", ")}
          />
          <DetailField
            label={t("dashboard.member.fields.tags")}
            value={member.tags.join(", ")}
          />
        </dl>
      </Card>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 className="text-ink text-base font-medium">
          {t("dashboard.forms.member.editTitle")}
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
          <input type="hidden" name="operation" value="update" />
          <input type="hidden" name="lng" value={lng} />
          <input type="hidden" name="id" value={member.id} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={nameId} label={t("dashboard.forms.member.name")}>
              <TextInput
                id={nameId}
                name="fullName"
                required
                maxLength={120}
                defaultValue={member.name}
              />
            </Field>

            <div className="flex flex-col gap-1">
              <Field id={groupId} label={t("dashboard.forms.member.group")}>
                <Select
                  id={groupId}
                  name="groupId"
                  required
                  defaultValue={currentGroup?.id ?? ""}
                  disabled={options.groups.length === 0}
                >
                  <option value="" disabled>
                    {options.groups.length === 0
                      ? t("dashboard.forms.member.noGroups")
                      : t("dashboard.forms.member.groupPlaceholder")}
                  </option>
                  {options.groups.map((option) => (
                    <option key={option.id} value={option.id}>
                      {optionLabel(option, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </Select>
              </Field>
              {member.group && !currentGroup && (
                <p className="text-ochre text-xs">
                  {t("dashboard.forms.member.groupUnknown", {
                    name: member.group,
                  })}
                </p>
              )}
            </div>

            <Field id={phoneId} label={t("dashboard.forms.member.phone")}>
              <TextInput
                id={phoneId}
                name="phone"
                maxLength={40}
                defaultValue={member.phone ?? ""}
                placeholder={t("dashboard.forms.member.phonePlaceholder")}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              name="federated"
              value="true"
              defaultChecked={member.federated}
              className="size-4 rounded border-border accent-green"
            />
            {t("dashboard.forms.member.federated")}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="flex flex-col gap-2">
              <legend className={LABEL_TEXT}>
                {t("dashboard.forms.member.tags")}
              </legend>
              {options.tags.length > 0 && (
                <input type="hidden" name="tagSection" value="1" />
              )}
              <Checkboxes
                name="tagIds"
                options={options.tags}
                emptyLabel={t("dashboard.forms.member.noTags")}
                inactiveSuffix={t("dashboard.forms.inactive")}
                selected={member.tags}
              />
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className={LABEL_TEXT}>
                {t("dashboard.forms.member.played")}
              </legend>
              {options.playedInstrumentTypes.length > 0 && (
                <input type="hidden" name="playedSection" value="1" />
              )}
              <Checkboxes
                name="playedInstrumentTypeIds"
                options={options.playedInstrumentTypes}
                emptyLabel={t("dashboard.forms.member.noPlayed")}
                inactiveSuffix={t("dashboard.forms.inactive")}
                selected={member.playedInstrumentTypes}
              />
            </fieldset>
          </div>

          <SubmitButton
            label={t("dashboard.forms.member.edit")}
            pendingLabel={t("dashboard.forms.working")}
          />
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-border sm:px-5">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.member.heldTitle")}
          </h2>
          <p className="text-ink-2 text-sm tabular-nums">
            {t("dashboard.member.heldCount", { count: member.held.length })}
          </p>
        </div>

        {member.held.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.member.noHeld")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {member.held.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/${lng}/dashboard/inventory/${row.id}`}
                  className="hover:bg-canvas flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green sm:px-5"
                >
                  <span className="text-ink">
                    {row.name}
                    <span className="ml-2 font-mono text-xs text-ink-2">
                      {row.code}
                    </span>
                  </span>
                  <span className="text-ink-2 text-xs">
                    {row.category} · {row.status}
                    {row.holderSince &&
                      ` · ${formatDate(row.holderSince, lng)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** The link back to the members list. */
function BackLink({ lng }: { lng: string }) {
  const { t } = useT("auth");

  return (
    <Link
      href={`/${lng}/dashboard/members`}
      className="text-green text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green rounded self-start"
    >
      ← {t("dashboard.member.back")}
    </Link>
  );
}
