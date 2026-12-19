"use client";

import { useParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { BackLink } from "@/component/ui/back-link";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import ConfirmDialog from "@/component/ui/confirm-dialog";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, LABEL_TEXT, TextInput } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import TagEditor, { type TagChoice } from "@/component/ui/TagEditor";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type ItemActionState, itemAction } from "./item-action";
import {
  formatDate,
  type ItemDetailView,
  type ItemFormOptions,
  type Option,
  optionLabel,
  type Reference,
} from "./view";

const NONE = "—";

/**
 * The movements the history knows, mapped to their copy key.
 *
 * The wire declares `action` as an open string, so the map is not the whole universe: a value it
does not carry is painted as the backend sent it instead of being dropped, because an untranslated
event is still information and a hidden one is not.
 */
// Keyed in lowercase and looked up after lowercasing the value: the backend sends the movement in
// the same uppercase it uses everywhere else (`ASSIGNED`, `LOCATION_CHANGED`), and comparing the two
// casings exactly is the trap that emptied the uniforms tab once already.
const HISTORY_ACTIONS: Record<string, string> = {
  assigned: "dashboard.detail.historyActions.assigned",
  unassigned: "dashboard.detail.historyActions.unassigned",
  location_changed: "dashboard.detail.historyActions.location_changed",
  status_changed: "dashboard.detail.historyActions.status_changed",
};

/** The submit action of a detail form: full width under the field on a phone, inline from sm. */
const SUBMIT_CLASS = "w-full sm:w-auto sm:self-start";

/** State of the page before any form was submitted. */
const INITIAL_STATE: ItemActionState = { status: "idle" };

/** The confirmation or the error of one form, shown only when that form is the one that saved. */
function FormFeedback({
  state,
  scope,
}: {
  state: ItemActionState;
  scope: string;
}) {
  const { t } = useT("app");

  if (state.scope !== scope) return null;

  if (state.status === "success") {
    return <StatusLine message={t("dashboard.forms.saved")} />;
  }

  if (state.status !== "error") return null;

  return (
    <ErrorBanner
      message={t(`dashboard.forms.errors.${state.code ?? "unknown"}`)}
      detail={state.detail}
    />
  );
}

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

/**
 * The choices of the tag editor: the tag catalog plus every tag the item already carries.
 *
 * `tagRefs` keeps the tags of the item even when the active catalog omits them (deactivated, or the
 * backend did not return them), so the union is what lets an attached tag render as a chip that can
 * be removed; the catalog alone is what the picker may add. Deduplicated by id, catalog order first,
 * and each choice mapped to the `{ id, name }` the editor paints.
 */
function tagChoices(
  catalog: Option[],
  tagRefs: Reference[],
  inactiveSuffix: string,
): TagChoice[] {
  const choices = catalog.map((option) => ({
    id: option.id,
    name: optionLabel(option, inactiveSuffix),
  }));
  const present = new Set(choices.map((choice) => choice.id));

  for (const ref of tagRefs) {
    if (present.has(ref.id)) continue;

    present.add(ref.id);
    choices.push({ id: ref.id, name: ref.label });
  }

  return choices;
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
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction, pending] = useActionState(
    itemAction,
    INITIAL_STATE,
  );
  // A new submission clears whatever the previous one left behind, whichever form it came from.
  const feedbackState = pending ? INITIAL_STATE : state;
  // Every card opens read-only: its fields are mounted only while its own Edit button is pressed.
  const [editingFields, setEditingFields] = useState(false);
  const [editingStatus, setEditingStatus] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [editingHolder, setEditingHolder] = useState(false);
  const [confirmingReturn, setConfirmingReturn] = useState(false);
  const holderFormId = useId();

  const editFormId = useId();
  const statusFormId = useId();
  const locationFormId = useId();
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
        <BackLink
          href={`/${lng}/dashboard/inventory`}
          label={t("dashboard.detail.back")}
        />
        <Card className="px-5 py-10 text-center">
          <p className="text-ink text-sm">
            {t("dashboard.detail.unavailable")}
          </p>
        </Card>
      </div>
    );
  }

  const currentCategory =
    options.categories.find(
      (category) => category.label.trim() === detail.category.trim(),
    ) ?? null;
  const currentStatus = findOption(options.statuses, detail.status);
  const currentLocation = findOption(options.locations, detail.location);
  // Returning uses the id the backend exposes directly: no name matching, and no guessed holder.
  const holderId = detail.holderId;
  // An edit form offers only active catalog entries plus the ones the record already points at:
  // an unattached inactive entry has nothing to do with this item.
  const categories = (
    detail.type === "other"
      ? options.categories
      : options.categories.filter(
          (category) => kindOfCategory(category.type) === detail.type,
        )
  ).filter(
    (category) => !category.inactive || category.id === currentCategory?.id,
  );
  const statusOptions = options.statuses.filter(
    (status) => !status.inactive || status.id === currentStatus?.id,
  );
  const locationOptions = options.locations.filter(
    (location) => !location.inactive || location.id === currentLocation?.id,
  );
  const tagOptions = tagChoices(
    options.tags.filter(
      (option) => !option.inactive || detail.tagIds.includes(option.id),
    ),
    detail.tagRefs,
    t("dashboard.forms.inactive"),
  );
  // A location the catalog does not carry cannot be submitted without clearing it, so the two
  // location controls step aside and the current value stays untouched.
  const locationEditable = detail.location === null || currentLocation !== null;
  // A card whose form could not be built has no Edit button: pressing it would reveal nothing.
  const statusEditable = statusOptions.length > 0;
  const locationWritable = locationEditable && locationOptions.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <BackLink
        href={`/${lng}/dashboard/inventory`}
        label={t("dashboard.detail.back")}
      />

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

      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-ink text-base font-medium">
              {t("dashboard.forms.item.editTitle")}
            </h2>
            {!editingFields && (
              <Button
                type="button"
                aria-expanded={false}
                aria-controls={editFormId}
                onClick={() => setEditingFields(true)}
              >
                {t("dashboard.forms.edit")}
              </Button>
            )}
          </div>

          <FormFeedback state={feedbackState} scope="update" />

          {editingFields ? (
            <form
              id={editFormId}
              action={formAction}
              className="flex flex-col gap-4"
            >
              <input type="hidden" name="operation" value="update" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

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
                <Field
                  id={categoryId}
                  label={t("dashboard.forms.item.category")}
                >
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
                    defaultValue={
                      currentCategory ? String(currentCategory.id) : ""
                    }
                    disabled={categories.length === 0}
                    options={categories.map((category) => ({
                      value: String(category.id),
                      label: optionLabel(
                        category,
                        t("dashboard.forms.inactive"),
                      ),
                    }))}
                  />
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
                    <CustomSelect
                      id={locationId}
                      name="locationId"
                      label={t("dashboard.forms.item.location")}
                      placeholder={t("dashboard.forms.item.noLocation")}
                      defaultValue={
                        currentLocation ? String(currentLocation.id) : ""
                      }
                      options={[
                        {
                          value: "",
                          label: t("dashboard.forms.item.noLocation"),
                        },
                        ...locationOptions.map((location) => ({
                          value: String(location.id),
                          label: optionLabel(
                            location,
                            t("dashboard.forms.inactive"),
                          ),
                        })),
                      ]}
                    />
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

              <TagEditor
                name="tagIds"
                label={t("dashboard.forms.tags")}
                addLabel={t("dashboard.forms.addTag")}
                removeLabel={(tagName) =>
                  t("dashboard.forms.removeTagLabel", { name: tagName })
                }
                emptyCatalogLabel={t("dashboard.forms.tagsCatalogEmpty")}
                options={tagOptions}
                defaultSelected={detail.tagIds}
              />

              <div className="flex flex-wrap items-center gap-2">
                <SubmitButton
                  label={t("dashboard.forms.item.edit")}
                  pendingLabel={t("dashboard.forms.working")}
                  className={SUBMIT_CLASS}
                />
                <Button type="button" onClick={() => setEditingFields(false)}>
                  {t("dashboard.forms.cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <DetailField
                label={t("dashboard.forms.item.name")}
                value={detail.name}
              />
              <DetailField
                label={t("dashboard.detail.fields.category")}
                value={detail.category}
              />
              {detail.type !== "uniform" && (
                <DetailField
                  label={t("dashboard.detail.fields.brand")}
                  value={detail.brand}
                />
              )}
              {detail.type !== "instrument" && (
                <DetailField
                  label={t("dashboard.detail.fields.size")}
                  value={detail.size}
                />
              )}
              <DetailField
                label={t("dashboard.detail.fields.location")}
                value={detail.location}
              />
              <div className="flex flex-col gap-1">
                <dt className={LABEL_TEXT}>
                  {t("dashboard.detail.fields.tags")}
                </dt>
                <dd className="text-ink text-sm">
                  {detail.tags.length === 0 ? (
                    NONE
                  ) : (
                    <span className="flex flex-wrap gap-1.5">
                      {detail.tags.map((tag) => (
                        <Tag key={tag}>{tag}</Tag>
                      ))}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-ink text-base font-medium">
            {detail.holder
              ? t("dashboard.forms.item.returnTitle")
              : t("dashboard.forms.item.assignTitle")}
          </h2>

          <FormFeedback state={feedbackState} scope="assign" />

          {detail.holder === null ? (
            options.members.length === 0 ? (
              <p className="text-ink-2 text-sm">
                {t("dashboard.forms.item.noMembers")}
              </p>
            ) : editingHolder ? (
              <form
                id={holderFormId}
                action={formAction}
                className="flex flex-col gap-4"
              >
                <input type="hidden" name="operation" value="assign" />
                <input type="hidden" name="lng" value={lng} />
                <input type="hidden" name="id" value={detail.id} />

                <Field id={memberId} label={t("dashboard.forms.item.member")}>
                  <CustomSelect
                    id={memberId}
                    name="personId"
                    label={t("dashboard.forms.item.member")}
                    placeholder={t("dashboard.forms.item.memberPlaceholder")}
                    required
                    requiredMessage={t(
                      "dashboard.forms.item.memberPlaceholder",
                    )}
                    defaultValue=""
                    options={options.members.map((member) => ({
                      value: String(member.id),
                      label: member.label,
                    }))}
                  />
                </Field>

                <div className="flex flex-wrap items-center gap-2">
                  <SubmitButton
                    label={t("dashboard.forms.item.assign")}
                    pendingLabel={t("dashboard.forms.working")}
                    className={SUBMIT_CLASS}
                  />
                  <Button type="button" onClick={() => setEditingHolder(false)}>
                    {t("dashboard.forms.cancel")}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-ink-2 text-sm">
                  {t("dashboard.detail.noHolder")}
                </p>
                <Button
                  type="button"
                  aria-expanded={false}
                  aria-controls={holderFormId}
                  onClick={() => setEditingHolder(true)}
                >
                  {t("dashboard.forms.edit")}
                </Button>
              </div>
            )
          ) : holderId !== null ? (
            <div className="flex flex-col gap-4">
              <p className="text-ink-2 text-sm">
                {t("dashboard.detail.heldBy", { name: detail.holder })}
              </p>

              <FormFeedback state={feedbackState} scope="return" />

              <div>
                <Button
                  type="button"
                  variant="danger"
                  className={SUBMIT_CLASS}
                  onClick={() => setConfirmingReturn(true)}
                >
                  {t("dashboard.forms.item.returnAction")}
                </Button>
              </div>

              {confirmingReturn && (
                <ConfirmDialog
                  title={t("dashboard.forms.item.returnConfirm.title")}
                  description={
                    <p className="text-ink-2 text-sm">
                      {t("dashboard.forms.item.returnConfirm.body")}
                    </p>
                  }
                  onCancel={() => setConfirmingReturn(false)}
                >
                  <form
                    action={(formData) => {
                      setConfirmingReturn(false);
                      formAction(formData);
                    }}
                    className="flex flex-col gap-3 px-4 py-4 sm:px-5"
                  >
                    <input type="hidden" name="operation" value="return" />
                    <input type="hidden" name="lng" value={lng} />
                    <input type="hidden" name="id" value={detail.id} />
                    <input type="hidden" name="personId" value={holderId} />

                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        onClick={() => setConfirmingReturn(false)}
                      >
                        {t("dashboard.forms.cancel")}
                      </Button>
                      <SubmitButton
                        label={t("dashboard.forms.item.returnConfirm.confirm")}
                        pendingLabel={t("dashboard.forms.working")}
                        variant="danger"
                      />
                    </div>
                  </form>
                </ConfirmDialog>
              )}
            </div>
          ) : (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.holderUnknown", { name: detail.holder })}
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-ink text-base font-medium">
              {t("dashboard.forms.item.statusTitle")}
            </h2>
            {statusEditable && !editingStatus && (
              <Button
                type="button"
                aria-expanded={false}
                aria-controls={statusFormId}
                onClick={() => setEditingStatus(true)}
              >
                {t("dashboard.forms.edit")}
              </Button>
            )}
          </div>

          <FormFeedback state={feedbackState} scope="status" />

          {statusOptions.length === 0 ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.noStatuses")}
            </p>
          ) : editingStatus ? (
            <form
              id={statusFormId}
              action={formAction}
              className="flex flex-col gap-4"
            >
              <input type="hidden" name="operation" value="status" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <Field id={statusId} label={t("dashboard.forms.item.status")}>
                <CustomSelect
                  id={statusId}
                  name="statusId"
                  label={t("dashboard.forms.item.status")}
                  placeholder={t("dashboard.forms.item.statusPlaceholder")}
                  required
                  requiredMessage={t("dashboard.forms.item.statusPlaceholder")}
                  defaultValue={currentStatus ? String(currentStatus.id) : ""}
                  options={statusOptions.map((status) => ({
                    value: String(status.id),
                    label: optionLabel(status, t("dashboard.forms.inactive")),
                  }))}
                />
              </Field>

              <Field id={noteId} label={t("dashboard.forms.item.note")}>
                <TextInput
                  id={noteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <SubmitButton
                  label={t("dashboard.forms.item.changeStatus")}
                  pendingLabel={t("dashboard.forms.working")}
                  className={SUBMIT_CLASS}
                />
                <Button type="button" onClick={() => setEditingStatus(false)}>
                  {t("dashboard.forms.cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <DetailField
                label={t("dashboard.detail.fields.status")}
                value={detail.status}
              />
            </dl>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-ink text-base font-medium">
              {t("dashboard.forms.item.locationTitle")}
            </h2>
            {locationWritable && !editingLocation && (
              <Button
                type="button"
                aria-expanded={false}
                aria-controls={locationFormId}
                onClick={() => setEditingLocation(true)}
              >
                {t("dashboard.forms.edit")}
              </Button>
            )}
          </div>

          <FormFeedback state={feedbackState} scope="location" />

          {!locationEditable ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.locationUnknown", {
                name: detail.location ?? NONE,
              })}
            </p>
          ) : locationOptions.length === 0 ? (
            <p className="text-ink-2 text-sm">
              {t("dashboard.forms.item.noLocations")}
            </p>
          ) : editingLocation ? (
            <form
              id={locationFormId}
              action={formAction}
              className="flex flex-col gap-4"
            >
              <input type="hidden" name="operation" value="location" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <Field id={moveId} label={t("dashboard.forms.item.location")}>
                <CustomSelect
                  id={moveId}
                  name="locationId"
                  label={t("dashboard.forms.item.location")}
                  placeholder={t("dashboard.forms.item.noLocation")}
                  defaultValue={
                    currentLocation ? String(currentLocation.id) : ""
                  }
                  options={[
                    { value: "", label: t("dashboard.forms.item.noLocation") },
                    ...locationOptions.map((location) => ({
                      value: String(location.id),
                      label: optionLabel(
                        location,
                        t("dashboard.forms.inactive"),
                      ),
                    })),
                  ]}
                />
              </Field>

              <Field id={moveNoteId} label={t("dashboard.forms.item.note")}>
                <TextInput
                  id={moveNoteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <SubmitButton
                  label={t("dashboard.forms.item.changeLocation")}
                  pendingLabel={t("dashboard.forms.working")}
                  className={SUBMIT_CLASS}
                />
                <Button type="button" onClick={() => setEditingLocation(false)}>
                  {t("dashboard.forms.cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <DetailField
                label={t("dashboard.detail.fields.location")}
                value={detail.location}
              />
            </dl>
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
                  <p className="text-ink text-sm">
                    {HISTORY_ACTIONS[entry.action.toLowerCase()]
                      ? t(HISTORY_ACTIONS[entry.action.toLowerCase()])
                      : entry.action}
                  </p>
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
