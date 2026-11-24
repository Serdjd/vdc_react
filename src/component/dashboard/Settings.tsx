"use client";

import { useParams } from "next/navigation";
import { useActionState, useId } from "react";
import { useFormStatus } from "react-dom";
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

const FIELD_CLASS =
  "rounded-xl border border-border bg-raised px-3 py-2 text-sm text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50";

const BADGE_CLASS = "rounded-full px-2 py-0.5 text-xs";

type FormAction = (formData: FormData) => void;

/** Submit button of one card form; it disables itself while that form is in flight. */
function SubmitButton({
  label,
  disabled = false,
  title,
  danger = false,
}: {
  label: string;
  disabled?: boolean;
  title?: string;
  danger?: boolean;
}) {
  const { t } = useT("auth");
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      title={title}
      className={`shrink-0 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50 disabled:opacity-40 disabled:cursor-not-allowed ${
        danger
          ? "border border-danger/40 text-danger enabled:hover:bg-danger/10"
          : "bg-yellow/10 text-yellow enabled:hover:bg-yellow/20"
      }`}
    >
      {pending ? t("dashboard.settings.working") : label}
    </button>
  );
}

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
        <h1 className="text-primary text-2xl font-semibold">
          {t("dashboard.settings.title")}
        </h1>
        <p className="text-muted text-sm mt-1">
          {t("dashboard.settings.subtitle")}
        </p>
      </div>

      {state.status === "error" && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4"
        >
          <p className="text-danger text-sm">
            {t(`dashboard.settings.errors.${state.code ?? "unknown"}`)}
          </p>
          {state.detail && (
            <p className="text-muted text-xs mt-1 break-words">
              {state.detail}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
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
    <Card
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
    </Card>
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
    <Card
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
    </Card>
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
    <Card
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
    </Card>
  );
}

/** Frame every card shares: title, description, results line, rows and the add form. */
function Card({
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
    <section className="flex flex-col rounded-2xl border border-border bg-surface overflow-hidden">
      <header className="px-5 py-4 border-b border-border">
        <h2 className="text-primary text-base font-medium">
          {t(`dashboard.settings.catalogs.${catalog}.title`)}
        </h2>
        <p className="text-muted text-sm mt-1">
          {t(`dashboard.settings.catalogs.${catalog}.description`)}
        </p>
      </header>

      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border">
        <p className="text-muted text-xs uppercase tracking-wide">
          {t("dashboard.settings.results")}
        </p>
        <p className="text-muted text-sm">{countLabel}</p>
      </div>

      {available && !includesInactive && (
        <p className="text-yellow text-xs px-5 py-3 border-b border-border">
          {t("dashboard.settings.activeOnly")}
        </p>
      )}

      {!available ? (
        <p className="px-5 py-8 text-center text-sm text-muted">
          {t("dashboard.settings.unavailable")}
        </p>
      ) : count === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">
          {t("dashboard.settings.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border/60">{children}</ul>
      )}

      <AddForm catalog={catalog} formAction={formAction} lng={lng} />
    </section>
  );
}

/** One editable entry: rename and deactivate while active, reactivate once deactivated. */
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

  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p
          className={`truncate text-sm ${
            active ? "text-primary" : "text-muted line-through"
          }`}
        >
          {name}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`${BADGE_CLASS} ${
              active ? "bg-success/10 text-success" : "bg-raised text-muted"
            }`}
          >
            {t(
              active
                ? "dashboard.settings.active"
                : "dashboard.settings.inactive",
            )}
          </span>
          {protectedEntry && (
            <span className={`${BADGE_CLASS} bg-yellow/10 text-yellow`}>
              {t("dashboard.settings.protected")}
            </span>
          )}
          {leader && (
            <span className="text-muted text-xs">
              {t("dashboard.settings.leader")}: {leader}
            </span>
          )}
        </div>
      </div>

      {active ? (
        <>
          <form
            action={formAction}
            key={`rename-${name}`}
            className="flex items-center gap-2"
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
            <input
              id={nameId}
              name="name"
              defaultValue={name}
              maxLength={120}
              className={`${FIELD_CLASS} w-40`}
            />
            <SubmitButton label={t("dashboard.settings.save")} />
          </form>

          <form action={formAction}>
            <HiddenFields
              operation="deactivate"
              catalog={catalog}
              lng={lng}
              id={id}
            />
            <SubmitButton
              label={t("dashboard.settings.deactivate")}
              danger
              disabled={protectedEntry}
              title={
                protectedEntry
                  ? t("dashboard.settings.protectedHint")
                  : undefined
              }
            />
          </form>
        </>
      ) : (
        <form action={formAction}>
          <HiddenFields
            operation="reactivate"
            catalog={catalog}
            lng={lng}
            id={id}
            name={name}
          />
          <SubmitButton label={t("dashboard.settings.reactivate")} />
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

  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p
          className={`truncate text-sm ${
            entry.active ? "text-primary" : "text-muted line-through"
          }`}
        >
          {entry.name}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted font-mono text-xs">{entry.code}</span>
          <span className={`${BADGE_CLASS} bg-raised text-muted`}>
            {t(`dashboard.settings.types.${entry.type}`)}
          </span>
          <span
            className={`${BADGE_CLASS} ${
              entry.active
                ? "bg-success/10 text-success"
                : "bg-raised text-muted"
            }`}
          >
            {t(
              entry.active
                ? "dashboard.settings.active"
                : "dashboard.settings.inactive",
            )}
          </span>
        </div>
      </div>

      {entry.active ? (
        <>
          <form
            action={formAction}
            key={`rename-${entry.code}-${entry.name}`}
            className="flex items-center gap-2"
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
            <input
              id={codeId}
              name="code"
              defaultValue={entry.code}
              maxLength={32}
              className={`${FIELD_CLASS} w-20`}
            />
            <label htmlFor={nameId} className="sr-only">
              {t("dashboard.settings.renameLabel", { name: entry.name })}
            </label>
            <input
              id={nameId}
              name="name"
              defaultValue={entry.name}
              maxLength={120}
              className={`${FIELD_CLASS} w-36`}
            />
            <SubmitButton label={t("dashboard.settings.save")} />
          </form>

          <form action={formAction}>
            <HiddenFields
              operation="deactivate"
              catalog="categories"
              lng={lng}
              id={entry.id}
            />
            <SubmitButton label={t("dashboard.settings.deactivate")} danger />
          </form>
        </>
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
          <SubmitButton label={t("dashboard.settings.reactivate")} />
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
      className="mt-auto flex flex-wrap items-end gap-2 px-5 py-4 border-t border-border"
    >
      <HiddenFields operation="create" catalog={catalog} lng={lng} />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={nameId} className="sr-only">
          {t("dashboard.settings.addLabel", { catalog: catalogTitle })}
        </label>
        <input
          id={nameId}
          name="name"
          placeholder={t("dashboard.settings.addPlaceholder")}
          maxLength={120}
          className={`${FIELD_CLASS} w-full`}
        />
      </div>

      {isCategory && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={codeId} className="sr-only">
              {t("dashboard.settings.codeLabel")}
            </label>
            <input
              id={codeId}
              name="code"
              placeholder={t("dashboard.settings.codePlaceholder")}
              maxLength={32}
              className={`${FIELD_CLASS} w-24`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={typeId} className="sr-only">
              {t("dashboard.settings.typeLabel")}
            </label>
            <select
              id={typeId}
              name="type"
              defaultValue=""
              required
              className={`${FIELD_CLASS} w-32`}
            >
              <option value="" disabled>
                {t("dashboard.settings.typePlaceholder")}
              </option>
              <option value="INSTRUMENT">
                {t("dashboard.settings.types.INSTRUMENT")}
              </option>
              <option value="UNIFORM">
                {t("dashboard.settings.types.UNIFORM")}
              </option>
            </select>
          </div>
        </>
      )}

      <SubmitButton label={t("dashboard.settings.add")} />
    </form>
  );
}
