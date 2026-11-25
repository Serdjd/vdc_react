"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useId } from "react";
import { useFormStatus } from "react-dom";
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

/** State of the page before any form was submitted. */
const INITIAL_STATE: ItemActionState = { status: "idle" };

const FIELD_CLASS =
  "rounded-xl border border-border bg-raised px-3 py-2 text-sm text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50";

const LABEL_CLASS = "text-muted text-xs uppercase tracking-wide";

const CARD_CLASS =
  "flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted text-xs uppercase tracking-wide">{label}</dt>
      <dd className="text-primary text-sm">{value || NONE}</dd>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">
      {children}
    </span>
  );
}

/** Submit button of a card; it disables itself while that form is in flight. */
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

/** The single banner every card of this page shares. */
function Failure({ state }: { state: ItemActionState }) {
  const { t } = useT("auth");

  if (state.status !== "error") return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4"
    >
      <p className="text-danger text-sm">
        {t(`dashboard.forms.errors.${state.code ?? "unknown"}`)}
      </p>
      {state.detail && (
        <p className="text-muted text-xs mt-1 break-words">{state.detail}</p>
      )}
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
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-primary text-sm">
            {t("dashboard.detail.unavailable")}
          </p>
        </div>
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

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">{detail.name}</h1>
          <p className="text-muted text-sm mt-1 font-mono">{detail.code}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{t(`dashboard.inventory.tabs.${detail.type}`)}</Badge>
          <Badge>{detail.status}</Badge>
          {detail.holder ? (
            <span className="rounded-full bg-blue/10 px-2.5 py-1 text-xs text-blue">
              {t("dashboard.detail.heldBy", { name: detail.holder })}
            </span>
          ) : (
            <Badge>{t("dashboard.detail.inStorage")}</Badge>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label={t("dashboard.detail.fields.category")}
            value={detail.category}
          />
          <Field
            label={t("dashboard.detail.fields.status")}
            value={detail.status}
          />
          <Field
            label={t("dashboard.detail.fields.location")}
            value={detail.location}
          />
          <Field
            label={t("dashboard.detail.fields.brand")}
            value={detail.brand}
          />
          <Field
            label={t("dashboard.detail.fields.size")}
            value={detail.size}
          />
          <Field
            label={t("dashboard.detail.fields.tags")}
            value={detail.tags.join(", ")}
          />
        </dl>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 flex flex-col gap-3">
        <h2 className="text-primary text-base font-medium">
          {t("dashboard.detail.holderTitle")}
        </h2>
        {detail.holder ? (
          <div className="flex flex-wrap items-baseline gap-3">
            <p className="text-primary text-sm">{detail.holder}</p>
            {detail.holderSince && (
              <p className="text-muted text-xs">
                {t("dashboard.detail.since", {
                  date: formatDate(detail.holderSince, lng),
                })}
              </p>
            )}
          </div>
        ) : (
          <p className="text-muted text-sm">{t("dashboard.detail.noHolder")}</p>
        )}
      </section>

      <Failure state={state} />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className={CARD_CLASS}>
          <h2 className="text-primary text-base font-medium">
            {t("dashboard.forms.item.editTitle")}
          </h2>

          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="operation" value="update" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={detail.id} />
            {detail.tagIds.map((tagId) => (
              <input key={tagId} type="hidden" name="tagIds" value={tagId} />
            ))}

            <div className="flex flex-col gap-1">
              <label htmlFor={nameId} className={LABEL_CLASS}>
                {t("dashboard.forms.item.name")}
              </label>
              <input
                id={nameId}
                name="name"
                required
                maxLength={120}
                defaultValue={detail.name}
                className={`${FIELD_CLASS} w-full`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={categoryId} className={LABEL_CLASS}>
                  {t("dashboard.forms.item.category")}
                </label>
                <select
                  id={categoryId}
                  name="categoryId"
                  required
                  defaultValue={currentCategory?.id ?? ""}
                  disabled={categories.length === 0}
                  className={`${FIELD_CLASS} w-full`}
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
                </select>
              </div>

              {detail.type !== "uniform" && (
                <div className="flex flex-col gap-1">
                  <label htmlFor={brandId} className={LABEL_CLASS}>
                    {t("dashboard.forms.item.brand")}
                  </label>
                  <input
                    id={brandId}
                    name="brand"
                    maxLength={120}
                    defaultValue={detail.brand ?? ""}
                    className={`${FIELD_CLASS} w-full`}
                  />
                </div>
              )}

              {detail.type !== "instrument" && (
                <div className="flex flex-col gap-1">
                  <label htmlFor={sizeId} className={LABEL_CLASS}>
                    {t("dashboard.forms.item.size")}
                  </label>
                  <input
                    id={sizeId}
                    name="size"
                    maxLength={32}
                    defaultValue={detail.size ?? ""}
                    className={`${FIELD_CLASS} w-full`}
                  />
                </div>
              )}

              {locationEditable ? (
                <div className="flex flex-col gap-1">
                  <label htmlFor={locationId} className={LABEL_CLASS}>
                    {t("dashboard.forms.item.location")}
                  </label>
                  <select
                    id={locationId}
                    name="locationId"
                    defaultValue={currentLocation?.id ?? ""}
                    className={`${FIELD_CLASS} w-full`}
                  >
                    <option value="">
                      {t("dashboard.forms.item.noLocation")}
                    </option>
                    {options.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {optionLabel(location, t("dashboard.forms.inactive"))}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <p className={LABEL_CLASS}>
                    {t("dashboard.forms.item.location")}
                  </p>
                  <p className="text-muted text-sm">
                    {t("dashboard.forms.item.locationUnknown", {
                      name: detail.location ?? NONE,
                    })}
                  </p>
                </div>
              )}
            </div>

            <p className="text-muted text-xs">
              {t("dashboard.forms.item.tagsReadOnly")}
            </p>

            <SubmitButton label={t("dashboard.forms.item.edit")} />
          </form>
        </section>

        <section className={CARD_CLASS}>
          <h2 className="text-primary text-base font-medium">
            {detail.holder
              ? t("dashboard.forms.item.returnTitle")
              : t("dashboard.forms.item.assignTitle")}
          </h2>

          {detail.holder === null ? (
            options.members.length === 0 ? (
              <p className="text-muted text-sm">
                {t("dashboard.forms.item.noMembers")}
              </p>
            ) : (
              <form action={formAction} className="flex flex-col gap-4">
                <input type="hidden" name="operation" value="assign" />
                <input type="hidden" name="lng" value={lng} />
                <input type="hidden" name="id" value={detail.id} />

                <div className="flex flex-col gap-1">
                  <label htmlFor={memberId} className={LABEL_CLASS}>
                    {t("dashboard.forms.item.member")}
                  </label>
                  <select
                    id={memberId}
                    name="personId"
                    required
                    defaultValue=""
                    className={`${FIELD_CLASS} w-full`}
                  >
                    <option value="" disabled>
                      {t("dashboard.forms.item.memberPlaceholder")}
                    </option>
                    {options.members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.label}
                      </option>
                    ))}
                  </select>
                </div>

                <SubmitButton label={t("dashboard.forms.item.assign")} />
              </form>
            )
          ) : holderMember ? (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="return" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />
              <input type="hidden" name="personId" value={holderMember.id} />

              <p className="text-muted text-sm">
                {t("dashboard.detail.heldBy", { name: detail.holder })}
              </p>

              <SubmitButton label={t("dashboard.forms.item.returnAction")} />
            </form>
          ) : (
            <p className="text-muted text-sm">
              {t("dashboard.forms.item.holderUnknown", { name: detail.holder })}
            </p>
          )}
        </section>

        <section className={CARD_CLASS}>
          <h2 className="text-primary text-base font-medium">
            {t("dashboard.forms.item.statusTitle")}
          </h2>

          {options.statuses.length === 0 ? (
            <p className="text-muted text-sm">
              {t("dashboard.forms.item.noStatuses")}
            </p>
          ) : (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="status" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <div className="flex flex-col gap-1">
                <label htmlFor={statusId} className={LABEL_CLASS}>
                  {t("dashboard.forms.item.status")}
                </label>
                <select
                  id={statusId}
                  name="statusId"
                  required
                  defaultValue={currentStatus?.id ?? ""}
                  className={`${FIELD_CLASS} w-full`}
                >
                  <option value="" disabled>
                    {t("dashboard.forms.item.statusPlaceholder")}
                  </option>
                  {options.statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {optionLabel(status, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor={noteId} className={LABEL_CLASS}>
                  {t("dashboard.forms.item.note")}
                </label>
                <input
                  id={noteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                  className={`${FIELD_CLASS} w-full`}
                />
              </div>

              <SubmitButton label={t("dashboard.forms.item.changeStatus")} />
            </form>
          )}
        </section>

        <section className={CARD_CLASS}>
          <h2 className="text-primary text-base font-medium">
            {t("dashboard.forms.item.locationTitle")}
          </h2>

          {!locationEditable ? (
            <p className="text-muted text-sm">
              {t("dashboard.forms.item.locationUnknown", {
                name: detail.location ?? NONE,
              })}
            </p>
          ) : options.locations.length === 0 ? (
            <p className="text-muted text-sm">
              {t("dashboard.forms.item.noLocations")}
            </p>
          ) : (
            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="operation" value="location" />
              <input type="hidden" name="lng" value={lng} />
              <input type="hidden" name="id" value={detail.id} />

              <div className="flex flex-col gap-1">
                <label htmlFor={moveId} className={LABEL_CLASS}>
                  {t("dashboard.forms.item.location")}
                </label>
                <select
                  id={moveId}
                  name="locationId"
                  defaultValue={currentLocation?.id ?? ""}
                  className={`${FIELD_CLASS} w-full`}
                >
                  <option value="">
                    {t("dashboard.forms.item.noLocation")}
                  </option>
                  {options.locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {optionLabel(location, t("dashboard.forms.inactive"))}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor={moveNoteId} className={LABEL_CLASS}>
                  {t("dashboard.forms.item.note")}
                </label>
                <input
                  id={moveNoteId}
                  name="note"
                  maxLength={200}
                  placeholder={t("dashboard.forms.item.notePlaceholder")}
                  className={`${FIELD_CLASS} w-full`}
                />
              </div>

              <SubmitButton label={t("dashboard.forms.item.changeLocation")} />
            </form>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <h2 className="text-primary text-base font-medium px-5 py-4 border-b border-border">
          {t("dashboard.detail.historyTitle")}
        </h2>

        {detail.history.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted">
            {t("dashboard.detail.noHistory")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {detail.history.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <div className="flex flex-col gap-1">
                  <p className="text-primary text-sm">{entry.action}</p>
                  <p className="text-muted text-xs">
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
                <p className="text-muted text-xs whitespace-nowrap">
                  {entry.changedAt ? formatDate(entry.changedAt, lng) : NONE}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** The link back to the inventory list. */
function BackLink({ lng }: { lng: string }) {
  const { t } = useT("auth");

  return (
    <Link
      href={`/${lng}/dashboard/inventory`}
      className="text-blue text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 rounded self-start"
    >
      ← {t("dashboard.detail.back")}
    </Link>
  );
}
