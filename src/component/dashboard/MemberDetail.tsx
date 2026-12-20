"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { Avatar } from "@/component/ui/avatar";
import { BackLink } from "@/component/ui/back-link";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT, TextInput } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import TagEditor from "@/component/ui/TagEditor";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import AttendanceCard from "./AttendanceCard";
import { type MemberActionState, memberAction } from "./member-action";
import {
  formatDate,
  type MemberDetailView,
  type MemberFormOptions,
  type Option,
  optionLabel,
  type Reference,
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

/**
 * The choices of a multi-value editor: the catalog plus every value the member already carries.
 *
 * A ref keeps a value the member has even when the active catalog omits it (deactivated, or the
 * backend did not return it), so the union is what lets an attached value render as a chip that can
 * be removed; the catalog alone is what the picker may add. Deduplicated by id, catalog order
 * first, and each choice mapped to the `{ id, name }` the editor paints.
 */
function editorChoices(
  catalog: Option[],
  refs: Reference[],
  inactiveSuffix: string,
): { id: number; name: string }[] {
  const choices = catalog.map((option) => ({
    id: option.id,
    name: optionLabel(option, inactiveSuffix),
  }));
  const present = new Set(choices.map((choice) => choice.id));

  for (const ref of refs) {
    if (present.has(ref.id)) continue;

    present.add(ref.id);
    choices.push({ id: ref.id, name: ref.label });
  }

  return choices;
}

/** One member: their profile, the writes it accepts and the items they hold today. */
export default function MemberDetail({
  member,
  options,
}: {
  member: MemberDetailView | null;
  options: MemberFormOptions;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction, pending] = useActionState(
    memberAction,
    INITIAL_STATE,
  );
  // A new submission clears whatever the previous one left behind, and only the edit form
  // (the one this page owns) reads its confirmation or its error.
  const feedback = !pending && state.scope === "update" ? state : INITIAL_STATE;
  // The detail card opens read-only: the fields are mounted only while the Edit button is pressed.
  const [editing, setEditing] = useState(false);

  const formId = useId();
  const nameId = useId();
  const groupId = useId();
  const phoneId = useId();
  const statsId = useId();

  if (member === null) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink
          href={`/${lng}/dashboard/members`}
          label={t("dashboard.member.back")}
        />
        <Card className="px-5 py-10 text-center">
          <p className="text-ink text-sm">
            {t("dashboard.member.unavailable")}
          </p>
        </Card>
      </div>
    );
  }

  const currentGroup = findOption(options.groups, member.group);
  const selectedTagIds = member.tagRefs.map((ref) => ref.id);
  const selectedPlayedIds = member.playedRefs.map((ref) => ref.id);
  // An edit form offers the active entries plus the ones the member already points at: an
  // unattached inactive entry has nothing to do with this member and stays out of the list.
  const groupOptions = options.groups.filter(
    (option) => !option.inactive || option.id === currentGroup?.id,
  );
  const attachedTags = new Set(selectedTagIds);
  const attachedPlayed = new Set(selectedPlayedIds);
  const tagOptions = editorChoices(
    options.tags.filter(
      (option) => !option.inactive || attachedTags.has(option.id),
    ),
    member.tagRefs,
    t("dashboard.forms.inactive"),
  );
  const playedOptions = editorChoices(
    options.playedInstrumentTypes.filter(
      (option) => !option.inactive || attachedPlayed.has(option.id),
    ),
    member.playedRefs,
    t("dashboard.forms.inactive"),
  );

  return (
    <div className="flex flex-col gap-6">
      <BackLink
        href={`/${lng}/dashboard/members`}
        label={t("dashboard.member.back")}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            id={member.id}
            name={member.name}
            photoPath={member.photoPath}
            className="size-12 text-base"
          />
          <h1 className="text-ink text-2xl font-semibold">{member.name}</h1>
        </div>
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
        </dl>
      </Card>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.forms.member.editTitle")}
          </h2>
          {!editing && (
            <Button
              type="button"
              aria-expanded={false}
              aria-controls={formId}
              onClick={() => setEditing(true)}
            >
              {t("dashboard.forms.edit")}
            </Button>
          )}
        </div>

        {editing && (
          <>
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
                feedback.status === "success"
                  ? t("dashboard.forms.saved")
                  : null
              }
            />

            <form
              id={formId}
              action={formAction}
              className="flex flex-col gap-4"
            >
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
                    <CustomSelect
                      id={groupId}
                      name="groupId"
                      label={t("dashboard.forms.member.group")}
                      placeholder={t("dashboard.forms.member.groupPlaceholder")}
                      noOptionsLabel={t("dashboard.forms.member.noGroups")}
                      required
                      requiredMessage={t(
                        "dashboard.forms.member.groupPlaceholder",
                      )}
                      defaultValue={currentGroup ? String(currentGroup.id) : ""}
                      disabled={groupOptions.length === 0}
                      options={groupOptions.map((option) => ({
                        value: String(option.id),
                        label: optionLabel(
                          option,
                          t("dashboard.forms.inactive"),
                        ),
                      }))}
                    />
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

              <label className="flex items-center gap-2 text-sm text-ink-2">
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
                <TagEditor
                  name="tagIds"
                  sectionMarker={{ name: "tagSection" }}
                  label={t("dashboard.forms.tags")}
                  addLabel={t("dashboard.forms.addTag")}
                  removeLabel={(tagName) =>
                    t("dashboard.forms.removeTagLabel", { name: tagName })
                  }
                  emptyCatalogLabel={t("dashboard.forms.tagsCatalogEmpty")}
                  options={tagOptions}
                  defaultSelected={selectedTagIds}
                />

                <TagEditor
                  name="playedInstrumentTypeIds"
                  sectionMarker={{ name: "playedSection" }}
                  label={t("dashboard.forms.member.played")}
                  addLabel={t("dashboard.forms.addPlayed")}
                  removeLabel={(name) =>
                    t("dashboard.forms.removeTagLabel", { name })
                  }
                  emptyCatalogLabel={t("dashboard.forms.member.noPlayed")}
                  options={playedOptions}
                  defaultSelected={selectedPlayedIds}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SubmitButton
                  label={t("dashboard.forms.member.edit")}
                  pendingLabel={t("dashboard.forms.working")}
                />
                <Button type="button" onClick={() => setEditing(false)}>
                  {t("dashboard.forms.cancel")}
                </Button>
              </div>
            </form>
          </>
        )}
      </Card>

      {member.attendance !== null && (
        <section className="flex flex-col gap-3" aria-labelledby={statsId}>
          <h2 id={statsId} className="text-ink text-base font-medium">
            {t("dashboard.member.statsTitle")}
          </h2>

          <AttendanceCard attendance={member.attendance} />
        </section>
      )}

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
