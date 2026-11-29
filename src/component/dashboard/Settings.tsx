"use client";

import { useParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { Button, DangerButton, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { LABEL_TEXT, TextInput } from "@/component/ui/field";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type CatalogActionState, catalogAction } from "./action";
import type { CatalogSectionView, CategoryView, SettingsView } from "./view";

/**
 * Settings: the six catalogs the backend owns, each with create, rename, deactivate and reactivate.
 *
 * Every card submits the same Server Action through one `useActionState`, so the single error banner
 * above the grid explains whichever card was rejected. Nothing is invented here: a catalog the
 * backend did not answer for renders its unavailable state instead of options.
 */

/** State of the page before any card was submitted. */
const INITIAL_STATE: CatalogActionState = { status: "idle" };

type FormAction = (formData: FormData) => void;

/** Fields every catalog form carries, plus the values only some operations need. */
function HiddenFields({
  operation,
  catalog,
  lng,
  id,
  name,
  code,
}: {
  operation: "create" | "rename" | "deactivate" | "reactivate";
  catalog: string;
  lng: string;
  id?: number;
  name?: string;
  code?: string;
}) {
  return (
    <>
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="catalog" value={catalog} />
      <input type="hidden" name="lng" value={lng} />
      {id !== undefined && <input type="hidden" name="id" value={id} />}
      {name !== undefined && <input type="hidden" name="name" value={name} />}
      {code !== undefined && <input type="hidden" name="code" value={code} />}
    </>
  );
}

export default function Settings({ view }: { view: SettingsView }) {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction] = useActionState(catalogAction, INITIAL_STATE);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-ink text-2xl font-semibold">
          {t("dashboard.settings.title")}
        </h1>
        <p className="text-ink-2 text-sm mt-1">
          {t("dashboard.settings.subtitle")}
        </p>
      </div>

      <ErrorBanner
        message={
          state.status === "error"
            ? t(`dashboard.settings.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={state.detail}
      />

      <div className="flex flex-col gap-6">
        {view.entryCatalogs.map((section) => (
          <EntryCatalogCard
            key={section.id}
            section={section}
            formAction={formAction}
            lng={lng}
          />
        ))}

        <CategoriesCard view={view} formAction={formAction} lng={lng} />
        <GroupsCard view={view} formAction={formAction} lng={lng} />
      </div>
    </div>
  );
}

/** One of the four catalogs that share `CatalogEntryView`. */
function EntryCatalogCard({
  section,
  formAction,
  lng,
}: {
  section: CatalogSectionView;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");

  return (
    <CatalogCard
      catalog={section.id}
      count={section.entries.length}
      countLabel={t("dashboard.settings.count", {
        count: section.entries.length,
      })}
      available={section.available}
      includesInactive={section.includesInactive}
      formAction={formAction}
      lng={lng}
    >
      {section.entries.map((entry) => (
        <EntryRow
          key={entry.id}
          catalog={section.id}
          id={entry.id}
          name={entry.name}
          active={entry.active}
          protectedEntry={entry.protected}
          formAction={formAction}
          lng={lng}
        />
      ))}
    </CatalogCard>
  );
}

/** Instrument and uniform categories: same operations plus a code and a type. */
function CategoriesCard({
  view,
  formAction,
  lng,
}: {
  view: SettingsView;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");

  return (
    <CatalogCard
      catalog="categories"
      count={view.categories.length}
      countLabel={t("dashboard.settings.categoryCount", {
        count: view.categories.length,
      })}
      available={view.categoriesAvailable}
      includesInactive={view.categoriesIncludeInactive}
      formAction={formAction}
      lng={lng}
    >
      {view.categories.map((category) => (
        <CategoryRow
          key={category.id}
          entry={category}
          formAction={formAction}
          lng={lng}
        />
      ))}
    </CatalogCard>
  );
}

/** Groups: the four catalog operations plus the read-only leader of the group. */
function GroupsCard({
  view,
  formAction,
  lng,
}: {
  view: SettingsView;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");

  return (
    <CatalogCard
      catalog="groups"
      count={view.groups.length}
      countLabel={t("dashboard.settings.groupCount", {
        count: view.groups.length,
      })}
      available={view.groupsAvailable}
      includesInactive={view.groupsIncludeInactive}
      formAction={formAction}
      lng={lng}
    >
      {view.groups.map((group) => (
        <EntryRow
          key={group.id}
          catalog="groups"
          id={group.id}
          name={group.name}
          active={group.active}
          leader={group.leader}
          formAction={formAction}
          lng={lng}
        />
      ))}
    </CatalogCard>
  );
}

/** Frame every card shares: title, description, results line, rows and the add form. */
function CatalogCard({
  catalog,
  count,
  countLabel,
  available,
  includesInactive,
  formAction,
  lng,
  children,
}: {
  catalog: string;
  count: number;
  countLabel: string;
  available: boolean;
  includesInactive: boolean;
  formAction: FormAction;
  lng: string;
  children: React.ReactNode;
}) {
  const { t } = useT("auth");

  return (
    <Card as="section" className="flex min-w-0 flex-col overflow-hidden">
      <header className="px-4 py-4 border-b border-border sm:px-5">
        <h2 className="text-ink text-base font-medium">
          {t(`dashboard.settings.catalogs.${catalog}.title`)}
        </h2>
        <p className="text-ink-2 text-sm mt-1">
          {t(`dashboard.settings.catalogs.${catalog}.description`)}
        </p>
      </header>

      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border sm:px-5">
        <p className={LABEL_TEXT}>{t("dashboard.settings.results")}</p>
        <p className="text-ink-2 text-sm tabular-nums">{countLabel}</p>
      </div>

      {available && !includesInactive && (
        <p className="text-ochre text-xs px-4 py-3 border-b border-border sm:px-5">
          {t("dashboard.settings.activeOnly")}
        </p>
      )}

      {!available ? (
        <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          {t("dashboard.settings.unavailable")}
        </p>
      ) : count === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          {t("dashboard.settings.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border/60">{children}</ul>
      )}

      <AddForm catalog={catalog} formAction={formAction} lng={lng} />
    </Card>
  );
}
/** One editable entry: rename on demand and deactivate while active, reactivate once deactivated. */
function EntryRow({
  catalog,
  id,
  name,
  active,
  protectedEntry = false,
  leader = null,
  formAction,
  lng,
}: {
  catalog: string;
  id: number;
  name: string;
  active: boolean;
  protectedEntry?: boolean;
  leader?: string | null;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");
  const nameId = useId();
  const formId = useId();
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:px-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p
            className={`truncate text-sm ${
              active ? "text-ink" : "text-ink-2 line-through"
            }`}
          >
            {name}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusTag
              label={t(
                active
                  ? "dashboard.settings.active"
                  : "dashboard.settings.inactive",
              )}
              tone={active ? "ok" : "neutral"}
            />
            {protectedEntry && (
              <Tag tone="warn">{t("dashboard.settings.protected")}</Tag>
            )}
            {leader && (
              <span className="min-w-0 break-words text-ink-2 text-xs">
                {t("dashboard.settings.leader")}: {leader}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {active && (
            <Button
              type="button"
              aria-expanded={editing}
              aria-controls={formId}
              onClick={() => setEditing(!editing)}
            >
              {editing
                ? t("dashboard.forms.cancel")
                : t("dashboard.settings.rename")}
            </Button>
          )}

          {active ? (
            <form action={formAction}>
              <HiddenFields
                operation="deactivate"
                catalog={catalog}
                lng={lng}
                id={id}
              />
              <DangerButton
                label={t("dashboard.settings.deactivate")}
                pendingLabel={t("dashboard.settings.working")}
                disabled={protectedEntry}
                title={
                  protectedEntry
                    ? t("dashboard.settings.protectedHint")
                    : undefined
                }
              />
            </form>
          ) : (
            <form action={formAction}>
              <HiddenFields
                operation="reactivate"
                catalog={catalog}
                lng={lng}
                id={id}
                name={name}
              />
              <SubmitButton
                label={t("dashboard.settings.reactivate")}
                pendingLabel={t("dashboard.settings.working")}
              />
            </form>
          )}
        </div>
      </div>

      {active && editing && (
        <form
          id={formId}
          action={formAction}
          key={`rename-${name}`}
          className="grid gap-2 sm:grid-cols-[minmax(0,26rem)_auto] sm:items-end sm:justify-start"
        >
          <HiddenFields
            operation="rename"
            catalog={catalog}
            lng={lng}
            id={id}
          />
          <label htmlFor={nameId} className="sr-only">
            {t("dashboard.settings.renameLabel", { name })}
          </label>
          <TextInput
            id={nameId}
            name="name"
            defaultValue={name}
            maxLength={120}
          />
          <SubmitButton
            label={t("dashboard.settings.save")}
            pendingLabel={t("dashboard.settings.working")}
          />
        </form>
      )}
    </li>
  );
}

/** One category: the entry row plus its code and the type it belongs to. */
function CategoryRow({
  entry,
  formAction,
  lng,
}: {
  entry: CategoryView;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");
  const codeId = useId();
  const nameId = useId();
  const formId = useId();
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:px-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p
            className={`truncate text-sm ${
              entry.active ? "text-ink" : "text-ink-2 line-through"
            }`}
          >
            {entry.name}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 break-all text-ink-2 font-mono text-xs">
              {entry.code}
            </span>
            <Tag>{t(`dashboard.settings.types.${entry.type}`)}</Tag>
            <StatusTag
              label={t(
                entry.active
                  ? "dashboard.settings.active"
                  : "dashboard.settings.inactive",
              )}
              tone={entry.active ? "ok" : "neutral"}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entry.active && (
            <Button
              type="button"
              aria-expanded={editing}
              aria-controls={formId}
              onClick={() => setEditing(!editing)}
            >
              {editing
                ? t("dashboard.forms.cancel")
                : t("dashboard.settings.rename")}
            </Button>
          )}

          {entry.active ? (
            <form action={formAction}>
              <HiddenFields
                operation="deactivate"
                catalog="categories"
                lng={lng}
                id={entry.id}
              />
              <DangerButton
                label={t("dashboard.settings.deactivate")}
                pendingLabel={t("dashboard.settings.working")}
              />
            </form>
          ) : (
            <form action={formAction}>
              <HiddenFields
                operation="reactivate"
                catalog="categories"
                lng={lng}
                id={entry.id}
                name={entry.name}
                code={entry.code}
              />
              <SubmitButton
                label={t("dashboard.settings.reactivate")}
                pendingLabel={t("dashboard.settings.working")}
              />
            </form>
          )}
        </div>
      </div>

      {entry.active && editing && (
        <form
          id={formId}
          action={formAction}
          key={`rename-${entry.code}-${entry.name}`}
          className="grid gap-2 sm:grid-cols-[minmax(0,9rem)_minmax(0,24rem)_auto] sm:items-end sm:justify-start"
        >
          <HiddenFields
            operation="rename"
            catalog="categories"
            lng={lng}
            id={entry.id}
          />
          <label htmlFor={codeId} className="sr-only">
            {t("dashboard.settings.codeLabel")}
          </label>
          <TextInput
            id={codeId}
            name="code"
            defaultValue={entry.code}
            maxLength={32}
          />
          <label htmlFor={nameId} className="sr-only">
            {t("dashboard.settings.renameLabel", { name: entry.name })}
          </label>
          <TextInput
            id={nameId}
            name="name"
            defaultValue={entry.name}
            maxLength={120}
          />
          <SubmitButton
            label={t("dashboard.settings.save")}
            pendingLabel={t("dashboard.settings.working")}
          />
        </form>
      )}
    </li>
  );
}

/** Create form at the bottom of a card; a category also asks for its code and type. */
function AddForm({
  catalog,
  formAction,
  lng,
}: {
  catalog: string;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("auth");
  const nameId = useId();
  const codeId = useId();
  const typeId = useId();
  const catalogTitle = t(`dashboard.settings.catalogs.${catalog}.title`);
  const isCategory = catalog === "categories";

  return (
    <form
      action={formAction}
      className="mt-auto flex flex-col gap-2 px-4 py-4 border-t border-border sm:flex-row sm:flex-wrap sm:items-end sm:px-5"
    >
      <HiddenFields operation="create" catalog={catalog} lng={lng} />

      <div className="flex min-w-0 flex-col gap-1 sm:flex-[1_1_10rem]">
        <label htmlFor={nameId} className="sr-only">
          {t("dashboard.settings.addLabel", { catalog: catalogTitle })}
        </label>
        <TextInput
          id={nameId}
          name="name"
          placeholder={t("dashboard.settings.addPlaceholder")}
          maxLength={120}
        />
      </div>

      {isCategory && (
        <>
          <div className="flex min-w-0 flex-col gap-1 sm:flex-[1_1_10rem]">
            <label htmlFor={codeId} className="sr-only">
              {t("dashboard.settings.codeLabel")}
            </label>
            <TextInput
              id={codeId}
              name="code"
              placeholder={t("dashboard.settings.codePlaceholder")}
              maxLength={32}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1 sm:flex-[1_1_10rem]">
            <label htmlFor={typeId} className="sr-only">
              {t("dashboard.settings.typeLabel")}
            </label>
            <CustomSelect
              id={typeId}
              name="type"
              label={t("dashboard.settings.typeLabel")}
              placeholder={t("dashboard.settings.typePlaceholder")}
              required
              requiredMessage={t("dashboard.settings.typePlaceholder")}
              options={[
                {
                  value: "INSTRUMENT",
                  label: t("dashboard.settings.types.INSTRUMENT"),
                },
                {
                  value: "UNIFORM",
                  label: t("dashboard.settings.types.UNIFORM"),
                },
              ]}
            />
          </div>
        </>
      )}

      <SubmitButton
        label={t("dashboard.settings.add")}
        pendingLabel={t("dashboard.settings.working")}
        className="sm:shrink-0"
      />
    </form>
  );
}
