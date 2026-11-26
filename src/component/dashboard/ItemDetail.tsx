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
import { type ItemActionState, itemAction } from "./item-action";
import {
  formatDate,
  type ItemDetailView,
  type ItemFormOptions,
  type Option,
  optionLabel,
} from "./view";

const NONE = "—";

/** The submit action of a detail form: full width under the field on a phone, inline from sm. */
const SUBMIT_CLASS = "w-full sm:w-auto sm:self-start";

/** State of the page before any form was submitted. */
const INITIAL_STATE: ItemActionState = { status: "idle" };

/** One read-only field of the detail description list. */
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
function findOption(options: Option[], name: string | null): Option | null {
  if (!name) return null;

  const needle = name.trim().toLowerCase();

  return (
    options.find((option) => option.label.trim().toLowerCase() === needle) ??
    null
  );
}

/** Families the categories of a given item family belong to. */
function kindOfCategory(
  type: "INSTRUMENT" | "UNIFORM",
): "instrument" | "uniform" {
  return type === "INSTRUMENT" ? "instrument" : "uniform";
}

/** One item: its descriptive fields, who holds it, its history and the writes it accepts. */
export default function ItemDetail({
  detail,
  options,
}: {
  detail: ItemDetailView | null;
  options: ItemFormOptions;
}) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction] = useActionState(itemAction, INITIAL_STATE);

  const nameId = useId();
  const categoryId = useId();
  const brandId = useId();
  const sizeId = useId();
  const locationId = useId();
  const memberId = useId();
  const statusId = useId();
  const noteId = useId();
  const moveId = useId();
  const moveNoteId = useId();

  if (detail === null) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink lng={lng} />
        <Card className="px-5 py-10 text-center">
          <p className="text-ink text-sm">
            {t("dashboard.detail.unavailable")}
          </p>
        </Card>
      </div>
    );
  }

  const categories =
    detail.type === "other"
      ? options.categories
      : options.categories.filter(
          (category) => kindOfCategory(category.type) === detail.type,
        );
  const currentCategory =
    options.categories.find(
      (category) => category.label.trim() === detail.category.trim(),
    ) ?? null;
  const currentStatus = findOption(options.statuses, detail.status);
  const currentLocation = findOption(options.locations, detail.location);
  // Returning an item takes the person id from the holder name, so it is only offered when
  // exactly one member carries that name: guessing between two would return it to the wrong one.
  const holderMatches = detail.holder
    ? options.members.filter(
        (member) =>
          member.label.trim().toLowerCase() ===
          detail.holder?.trim().toLowerCase(),
      )
    : [];
  const holderMember = holderMatches.length === 1 ? holderMatches[0] : null;
  // A location the catalog does not carry cannot be submitted without clearing it, so the two
  // location controls step aside and the current value stays untouched.
  const locationEditable = detail.location === null || currentLocation !== null;

  return (
    <div className="flex flex-col gap-6">
      <BackLink lng={lng} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-ink text-2xl font-semibold">{detail.name}</h1>
          <p className="text-ink-2 mt-1 font-mono text-sm">{detail.code}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tag>{t(`dashboard.inventory.tabs.${detail.type}`)}</Tag>
          <StatusTag label={detail.status} />
          {detail.holder ? (
            <Tag tone="ok">
              {t("dashboard.detail.heldBy", { name: detail.holder })}
            </Tag>
          ) : (
            <Tag>{t("dashboard.detail.inStorage")}</Tag>
          )}
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DetailField
            label={t("dashboard.detail.fields.category")}
            value={detail.category}
          />
          <DetailField
            label={t("dashboard.detail.fields.status")}
            value={detail.status}
          />
          <DetailField
            label={t("dashboard.detail.fields.location")}
            value={detail.location}
          />
          <DetailField
            label={t("dashboard.detail.fields.brand")}
            value={detail.brand}
          />
          <DetailField
            label={t("dashboard.detail.fields.size")}
            value={detail.size}
          />
          <DetailField
            label={t("dashboard.detail.fields.tags")}
            value={detail.tags.join(", ")}
          />
        </dl>
      </Card>

      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-ink text-base font-medium">
          {t("dashboard.detail.holderTitle")}
        </h2>
        {detail.holder ? (
          <div className="flex flex-wrap items-baseline gap-3">
            <p className="text-ink text-sm">{detail.holder}</p>
            {detail.holderSince && (
              <p className="text-ink-2 text-xs">
                {t("dashboard.detail.since", {
                  date: formatDate(detail.holderSince, lng),
                })}
              </p>
            )}
          </div>
        ) : (
          <p className="text-ink-2 text-sm">{t("dashboard.detail.noHolder")}</p>
        )}
      </Card>

      <ErrorBanner
        message={
          state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={state.detail}
      />

      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.forms.item.editTitle")}
          </h2>

          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="operation" value="update" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={detail.id} />
            {detail.tagIds.map((tagId) => (
              <input key={tagId} type="hidden" name="tagIds" value={tagId} />
            ))}

            <Field id={nameId} label={t("dashboard.forms.item.name")}>
              <TextInput
                id={nameId}
                name="name"
                required
                maxLength={120}
                defaultValue={detail.name}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={categoryId} label={t("dashboard.forms.item.category")}>
                <Select
                  id={categoryId}
                  name="categoryId"
                  required
                  defaultValue={currentCategory?.id ?? ""}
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

              {detail.type !== "uniform" && (
                <Field id={brandId} label={t("dashboard.forms.item.brand")}>
                  <TextInput
                    id={brandId}
                    name="brand"
                    maxLength={120}
                    defaultValue={detail.brand ?? ""}
                  />
                </Field>
              )}

              {detail.type !== "instrument" && (
                <Field id={sizeId} label={t("dashboard.forms.item.size")}>
                  <TextInput
                    id={sizeId}
                    name="size"
                    maxLength={32}
                    defaultValue={detail.size ?? ""}
                  />
                </Field>
              )}

              {locationEditable ? (
                <Field
                  id={locationId}
                  label={t("dashboard.forms.item.location")}
                >
                  <Select
                    id={locationId}
                    name="locationId"
                    defaultValue={currentLocation?.id ?? ""}
                  >
                    <option value="">
                      {t("dashboard.forms.item.noLocation")}
                    </option>
                    {options.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {optionLabel(location, t("dashboard.forms.inactive"))}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <div className="flex flex-col gap-1">
                  <p className={LABEL_TEXT}>
                    {t("dashboard.forms.item.location")}
                  </p>
                  <p className="text-ink-2 text-sm">
                    {t("dashboard.forms.item.locationUnknown", {
                      name: detail.location ?? NONE,
                    })}
                  </p>
                </div>
              )}
            </div>

            <p className="text-ink-2 text-xs">
              {t("dashboard.forms.item.tagsReadOnly")}
            </p>

            <SubmitButton
              label={t("dashboard.forms.item.edit")}
              pendingLabel={t("dashboard.forms.working")}
              className={SUBMIT_CLASS}
            />
          </form>
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-ink text-base font-medium">
            {detail.holder
              ? t("dashboard.forms.item.returnTitle")
              : t("dashboard.forms.item.assignTitle")}
          </h2>

          {detail.holder === null ? (
            options.members.length === 0 ? (
              <p className="text-ink-2 text-sm">
                {t("dashboard.forms.item.noMembers")}
              </p>
            ) : (
              <form action={formAction} className="flex flex-col gap-4">
                <input type="hidden" name="operation" value="assign" />
                <input type="hidden" name="lng" value={lng} />
                <input type="hidden" name="id" value={detail.id} />

                <Field id={memberId} label={t("dashboard.forms.item.member")}>
                  <Select
                    id={memberId}
                    name="personId"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      {t("dashboard.forms.item.memberPlaceholder")}
                    </option>
                    {options.members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.label}
                      </option>
                    ))}
                  </Select>
                </Field>

                <SubmitButton
                  label={t("dashboard.forms.item.assign")}
                  pendingLabel={t("dashboard.forms.working")}
                  className={SUBMIT_CLASS}
                />
              </form>
            )
          ) : holderMember ? (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="return" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />
              <input type="hidden" name="personId" value={holderMember.id} />

              <p className="text-ink-2 text-sm">
                {t("dashboard.detail.heldBy", { name: detail.holder })}
              </p>

              <SubmitButton
                label={t("dashboard.forms.item.returnAction")}
                pendingLabel={t("dashboard.forms.working")}
                className={SUBMIT_CLASS}
              />
            </form>
          ) : (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.holderUnknown", { name: detail.holder })}
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.forms.item.statusTitle")}
          </h2>

          {options.statuses.length === 0 ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.noStatuses")}
            </p>
          ) : (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="status" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <Field id={statusId} label={t("dashboard.forms.item.status")}>
                <Select
                  id={statusId}
                  name="statusId"
                  required
                  defaultValue={currentStatus?.id ?? ""}
                >
                  <option value="" disabled>
                    {t("dashboard.forms.item.statusPlaceholder")}
                  </option>
                  {options.statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {optionLabel(status, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field id={noteId} label={t("dashboard.forms.item.note")}>
                <TextInput
                  id={noteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                />
              </Field>

              <SubmitButton
                label={t("dashboard.forms.item.changeStatus")}
                pendingLabel={t("dashboard.forms.working")}
                className={SUBMIT_CLASS}
              />
            </form>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-ink text-base font-medium">
            {t("dashboard.forms.item.locationTitle")}
          </h2>

          {!locationEditable ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.locationUnknown", {
                name: detail.location ?? NONE,
              })}
            </p>
          ) : options.locations.length === 0 ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.noLocations")}
            </p>
          ) : (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="location" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <Field id={moveId} label={t("dashboard.forms.item.location")}>
                <Select
                  id={moveId}
                  name="locationId"
                  defaultValue={currentLocation?.id ?? ""}
                >
                  <option value="">
                    {t("dashboard.forms.item.noLocation")}
                  </option>
                  {options.locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {optionLabel(location, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field id={moveNoteId} label={t("dashboard.forms.item.note")}>
                <TextInput
                  id={moveNoteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                />
              </Field>

              <SubmitButton
                label={t("dashboard.forms.item.changeLocation")}
                pendingLabel={t("dashboard.forms.working")}
                className={SUBMIT_CLASS}
              />
            </form>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <h2 className="text-ink text-base font-medium px-4 py-4 border-b border-border sm:px-5">
          {t("dashboard.detail.historyTitle")}
        </h2>

        {detail.history.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.detail.noHistory")}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {detail.history.map((entry) => (
              <li
                key={entry.id}
                className="flex min-h-16 flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4 sm:px-5"
              >
                <div className="flex flex-col gap-1">
                  <p className="text-ink text-sm">{entry.action}</p>
                  <p className="text-ink-2 text-xs">
                    {[
                      entry.member &&
                        t("dashboard.detail.historyMember", {
                          name: entry.member,
                        }),
                      entry.location,
                      entry.status,
                      entry.note,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <p className="text-ink-2 whitespace-nowrap text-xs tabular-nums">
                  {entry.changedAt ? formatDate(entry.changedAt, lng) : NONE}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** The link back to the inventory list. */
function BackLink({ lng }: { lng: string }) {
  const { t } = useT("auth");

  return (
    <Link
      href={`/${lng}/dashboard/inventory`}
      className="text-green self-start rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
    >
      ← {t("dashboard.detail.back")}
    </Link>
  );
}
