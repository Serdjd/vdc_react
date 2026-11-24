"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useId } from "react";
import { useFormStatus } from "react-dom";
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

const FIELD_CLASS =
  "rounded-xl border border-border bg-raised px-3 py-2 text-sm text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50";

const LABEL_CLASS = "text-muted text-xs uppercase tracking-wide";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted text-xs uppercase tracking-wide">{label}</dt>
      <dd className="text-primary text-sm">{value || NONE}</dd>
    </div>
  );
}

/** Submit button of the edit form; it disables itself while the form is in flight. */
function SubmitButton({ label }: { label: string }) {
  const { t } = useT("auth");
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="self-start rounded-xl bg-yellow/10 px-3 py-2 text-sm font-medium text-yellow transition-colors enabled:hover:bg-yellow/20 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50"
    >
      {pending ? t("dashboard.forms.working") : label}
    </button>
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
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-primary text-sm">
            {t("dashboard.member.unavailable")}
          </p>
        </div>
      </div>
    );
  }

  const currentGroup = findOption(options.groups, member.group);

  return (
    <div className="flex flex-col gap-6">
      <BackLink lng={lng} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-primary text-2xl font-semibold">{member.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {member.group && (
            <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">
              {member.group}
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-1 text-xs ${
              member.federated
                ? "bg-success/10 text-success"
                : "bg-raised text-muted"
            }`}
          >
            {member.federated
              ? t("dashboard.membersPage.federated")
              : t("dashboard.membersPage.notFederated")}
          </span>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("dashboard.member.fields.group")}
            value={member.group}
          />
          <Field
            label={t("dashboard.member.fields.phone")}
            value={member.phone}
          />
          <Field
            label={t("dashboard.member.fields.played")}
            value={member.playedInstrumentTypes.join(", ")}
          />
          <Field
            label={t("dashboard.member.fields.tags")}
            value={member.tags.join(", ")}
          />
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-primary text-base font-medium">
          {t("dashboard.forms.member.editTitle")}
        </h2>

        {state.status === "error" && (
          <div
            role="alert"
            className="rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4"
          >
            <p className="text-danger text-sm">
              {t(`dashboard.forms.errors.${state.code ?? "unknown"}`)}
            </p>
            {state.detail && (
              <p className="text-muted text-xs mt-1 break-words">
                {state.detail}
              </p>
            )}
          </div>
        )}

        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="operation" value="update" />
          <input type="hidden" name="lng" value={lng} />
          <input type="hidden" name="id" value={member.id} />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={nameId} className={LABEL_CLASS}>
                {t("dashboard.forms.member.name")}
              </label>
              <input
                id={nameId}
                name="fullName"
                required
                maxLength={120}
                defaultValue={member.name}
                className={`${FIELD_CLASS} w-full`}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor={groupId} className={LABEL_CLASS}>
                {t("dashboard.forms.member.group")}
              </label>
              <select
                id={groupId}
                name="groupId"
                required
                defaultValue={currentGroup?.id ?? ""}
                disabled={options.groups.length === 0}
                className={`${FIELD_CLASS} w-full`}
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
              </select>
              {member.group && !currentGroup && (
                <p className="text-yellow text-xs">
                  {t("dashboard.forms.member.groupUnknown", {
                    name: member.group,
                  })}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor={phoneId} className={LABEL_CLASS}>
                {t("dashboard.forms.member.phone")}
              </label>
              <input
                id={phoneId}
                name="phone"
                maxLength={40}
                defaultValue={member.phone ?? ""}
                placeholder={t("dashboard.forms.member.phonePlaceholder")}
                className={`${FIELD_CLASS} w-full`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              name="federated"
              value="true"
              defaultChecked={member.federated}
              className="size-4 rounded border-border accent-yellow"
            />
            {t("dashboard.forms.member.federated")}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="flex flex-col gap-2">
              <legend className={LABEL_CLASS}>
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
              <legend className={LABEL_CLASS}>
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

          <SubmitButton label={t("dashboard.forms.member.edit")} />
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <h2 className="text-primary text-base font-medium">
            {t("dashboard.member.heldTitle")}
          </h2>
          <p className="text-muted text-sm">
            {t("dashboard.member.heldCount", { count: member.held.length })}
          </p>
        </div>

        {member.held.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted">
            {t("dashboard.member.noHeld")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {member.held.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/${lng}/dashboard/inventory/${row.id}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-sm hover:bg-raised focus-visible:outline-none focus-visible:bg-raised"
                >
                  <span className="text-primary">
                    {row.name}
                    <span className="ml-2 font-mono text-xs text-muted">
                      {row.code}
                    </span>
                  </span>
                  <span className="text-muted text-xs">
                    {row.category} · {row.status}
                    {row.holderSince &&
                      ` · ${formatDate(row.holderSince, lng)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** The link back to the members list. */
function BackLink({ lng }: { lng: string }) {
  const { t } = useT("auth");

  return (
    <Link
      href={`/${lng}/dashboard/members`}
      className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded self-start"
    >
      ← {t("dashboard.member.back")}
    </Link>
  );
}
