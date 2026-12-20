"use client";

import { useParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { Button, DangerButton, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import ConfirmDialog from "@/component/ui/confirm-dialog";
import { ErrorBanner } from "@/component/ui/error-banner";
import { LABEL_TEXT, TextInput } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type CatalogActionState, catalogAction } from "./action";
import type {
  CatalogSectionView,
  CategoryView,
  GroupView,
  LeaderCandidate,
  SettingsView,
} from "./view";

/**
 * Settings: the six catalogs the backend owns, each with create, rename, deactivate and reactivate.
 *
 * Every card submits the same Server Action through one `useActionState`, and each result carries the
 * scope of the form that submitted, so the confirmation or the error appears beside that form alone.
 * Deactivating asks for confirmation first; the rest of the operations submit immediately. Nothing is
 * invented here: a catalog the backend did not answer for renders its unavailable state instead of
 * options.
 */

/** State of the page before any card was submitted. */
const INITIAL_STATE: CatalogActionState = { status: "idle" };

type FormAction = (formData: FormData) => void;

type Operation =
  | "create"
  | "rename"
  | "deactivate"
  | "reactivate"
  | "appointLeader"
  | "removeLeader";

/** Scope of one form: the action builds the same string from the posted fields. */
function formScope(operation: Operation, catalog: string, id?: number): string {
  return `${operation}:${catalog}:${id ?? "-"}`;
}

/** The confirmation or the error of one form, shown only when that form is the one that saved. */
function FormFeedback({
  state,
  scope,
  className = "",
}: {
  state: CatalogActionState;
  scope: string;
  className?: string;
}) {
  const { t } = useT("app");

  if (state.scope !== scope) return null;

  if (state.status === "success") {
    return (
      <div className={className}>
        <StatusLine message={t("dashboard.forms.saved")} />
      </div>
    );
  }

  if (state.status !== "error") return null;

  return (
    <div className={className}>
      <ErrorBanner
        message={t(`dashboard.settings.errors.${state.code ?? "unknown"}`)}
        detail={state.detail}
      />
    </div>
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
  operation: Operation;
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

export default function Settings({
  view,
  canAdmin,
}: {
  view: SettingsView;
  /** Only an ADMIN sees the accounts list and manages the leader of each section. */
  canAdmin: boolean;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction, pending] = useActionState(
    catalogAction,
    INITIAL_STATE,
  );
  // A new submission clears whatever the previous one left behind, whichever form it came from.
  const feedbackState = pending ? INITIAL_STATE : state;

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

      <div className="flex flex-col gap-6">
        {view.entryCatalogs.map((section) => (
          <EntryCatalogCard
            key={section.id}
            section={section}
            state={feedbackState}
            formAction={formAction}
            lng={lng}
          />
        ))}

        <CategoriesCard
          view={view}
          state={feedbackState}
          formAction={formAction}
          lng={lng}
        />
        <GroupsCard
          view={view}
          canAdmin={canAdmin}
          state={feedbackState}
          formAction={formAction}
          lng={lng}
        />
        {canAdmin && <AccountsCard users={view.users} />}
      </div>
    </div>
  );
}

/** One of the four catalogs that share `CatalogEntryView`. */
function EntryCatalogCard({
  section,
  state,
  formAction,
  lng,
}: {
  section: CatalogSectionView;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");

  return (
    <CatalogCard
      catalog={section.id}
      count={section.entries.length}
      countLabel={t("dashboard.settings.count", {
        count: section.entries.length,
      })}
      available={section.available}
      includesInactive={section.includesInactive}
      state={state}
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
          state={state}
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
  state,
  formAction,
  lng,
}: {
  view: SettingsView;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");

  return (
    <CatalogCard
      catalog="categories"
      count={view.categories.length}
      countLabel={t("dashboard.settings.categoryCount", {
        count: view.categories.length,
      })}
      available={view.categoriesAvailable}
      includesInactive={view.categoriesIncludeInactive}
      state={state}
      formAction={formAction}
      lng={lng}
    >
      {view.categories.map((category) => (
        <CategoryRow
          key={category.id}
          entry={category}
          state={state}
          formAction={formAction}
          lng={lng}
        />
      ))}
    </CatalogCard>
  );
}

/** Groups: the four catalog operations plus the leader of the group. */
function GroupsCard({
  view,
  canAdmin,
  state,
  formAction,
  lng,
}: {
  view: SettingsView;
  canAdmin: boolean;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");

  return (
    <CatalogCard
      catalog="groups"
      count={view.groups.length}
      countLabel={t("dashboard.settings.groupCount", {
        count: view.groups.length,
      })}
      available={view.groupsAvailable}
      includesInactive={view.groupsIncludeInactive}
      state={state}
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
          leaderControls={
            canAdmin ? (
              <LeaderControls
                group={group}
                candidates={view.leaderCandidates}
                formAction={formAction}
                lng={lng}
              />
            ) : null
          }
          state={state}
          formAction={formAction}
          lng={lng}
        />
      ))}
    </CatalogCard>
  );
}

/**
 * The admin-only accounts list: every login with its name, email, role and active state.
 *
 * Read-only on purpose: the page offers no write against an account. `null` means the read did not
 * answer, and the card says so instead of claiming there are no accounts.
 */
function AccountsCard({ users }: { users: SettingsView["users"] }) {
  const { t } = useT("app");

  return (
    <Card as="section" className="flex min-w-0 flex-col overflow-hidden">
      <header className="px-4 py-4 border-b border-border sm:px-5">
        <h2 className="text-ink text-base font-medium">
          {t("dashboard.settings.accounts.title")}
        </h2>
        <p className="text-ink-2 text-sm mt-1">
          {t("dashboard.settings.accounts.description")}
        </p>
      </header>

      {users === null ? (
        <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          {t("dashboard.settings.accounts.unavailable")}
        </p>
      ) : users.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          {t("dashboard.settings.accounts.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {users.map((user) => (
            <li
              key={user.id}
              className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-4 md:px-5"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate text-sm text-ink">{user.name}</p>
                <p className="min-w-0 break-all text-ink-2 text-xs">
                  {user.email}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Tag>{t(`dashboard.settings.roles.${user.role}`)}</Tag>
                <StatusTag
                  label={t(
                    user.active
                      ? "dashboard.settings.active"
                      : "dashboard.settings.inactive",
                  )}
                  tone={user.active ? "ok" : "neutral"}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/**
 * The leader management of one section, shown to an ADMIN only.
 *
 * A section without a leader offers the members of that section who hold a MUSICIAN account; one
 * with a leader offers to remove them. The result of the write is painted by the row, so the line
 * survives the revalidated group flipping between the two forms.
 */
function LeaderControls({
  group,
  candidates,
  formAction,
  lng,
}: {
  group: GroupView;
  candidates: LeaderCandidate[] | null;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");
  const pickerId = useId();
  const hasLeader = group.leaderPersonId !== null || group.leader !== null;

  if (hasLeader) {
    return (
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <HiddenFields
          operation="removeLeader"
          catalog="groups"
          lng={lng}
          id={group.id}
        />
        <SubmitButton
          label={t("dashboard.settings.removeLeader")}
          pendingLabel={t("dashboard.settings.working")}
        />
      </form>
    );
  }

  if (candidates === null) {
    return (
      <p className="text-ink-2 text-xs">
        {t("dashboard.settings.noLeaderCandidatesUnavailable")}
      </p>
    );
  }

  const options = candidates
    .filter((candidate) => candidate.groupId === group.id)
    .map((candidate) => ({
      value: String(candidate.id),
      label: candidate.label,
    }));

  if (options.length === 0) {
    return (
      <p className="text-ink-2 text-xs">
        {t("dashboard.settings.noLeaderCandidates")}
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
    >
      <HiddenFields
        operation="appointLeader"
        catalog="groups"
        lng={lng}
        id={group.id}
      />
      <label htmlFor={pickerId} className="sr-only">
        {t("dashboard.settings.leaderLabel")}
      </label>
      <CustomSelect
        id={pickerId}
        name="personId"
        label={t("dashboard.settings.leaderLabel")}
        placeholder={t("dashboard.settings.leaderPlaceholder")}
        required
        requiredMessage={t("dashboard.settings.leaderRequired")}
        noOptionsLabel={t("dashboard.settings.noLeaderCandidates")}
        options={options}
        className="sm:w-64"
      />
      <SubmitButton
        label={t("dashboard.settings.appointLeader")}
        pendingLabel={t("dashboard.settings.working")}
        className="sm:shrink-0"
      />
    </form>
  );
}

/** Frame every card shares: title, description, results line, rows and the add form. */
function CatalogCard({
  catalog,
  count,
  countLabel,
  available,
  includesInactive,
  state,
  formAction,
  lng,
  children,
}: {
  catalog: string;
  count: number;
  countLabel: string;
  available: boolean;
  includesInactive: boolean;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
  children: React.ReactNode;
}) {
  const { t } = useT("app");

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

      <AddForm
        catalog={catalog}
        state={state}
        formAction={formAction}
        lng={lng}
      />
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
  leaderControls = null,
  state,
  formAction,
  lng,
}: {
  catalog: string;
  id: number;
  name: string;
  active: boolean;
  protectedEntry?: boolean;
  leader?: string | null;
  leaderControls?: React.ReactNode;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");
  const nameId = useId();
  const formId = useId();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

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
            <>
              <Button
                type="button"
                variant="danger"
                disabled={protectedEntry}
                title={
                  protectedEntry
                    ? t("dashboard.settings.protectedHint")
                    : undefined
                }
                onClick={() => setConfirming(true)}
              >
                {t("dashboard.settings.deactivate")}
              </Button>

              {confirming && (
                <ConfirmDialog
                  title={t("dashboard.settings.deactivateConfirm.title", {
                    name,
                  })}
                  description={
                    <p className="text-ink-2 text-sm">
                      {t("dashboard.settings.deactivateConfirm.body")}
                    </p>
                  }
                  onCancel={() => setConfirming(false)}
                >
                  <form
                    action={(formData) => {
                      setConfirming(false);
                      formAction(formData);
                    }}
                    className="flex flex-col gap-3 px-4 py-4 sm:px-5"
                  >
                    <HiddenFields
                      operation="deactivate"
                      catalog={catalog}
                      lng={lng}
                      id={id}
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        onClick={() => setConfirming(false)}
                      >
                        {t("dashboard.forms.cancel")}
                      </Button>
                      <DangerButton
                        label={t(
                          "dashboard.settings.deactivateConfirm.confirm",
                        )}
                        pendingLabel={t("dashboard.settings.working")}
                      />
                    </div>
                  </form>
                </ConfirmDialog>
              )}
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
              <SubmitButton
                label={t("dashboard.settings.reactivate")}
                pendingLabel={t("dashboard.settings.working")}
              />
            </form>
          )}
        </div>
      </div>

      {/* Both scopes stay mounted so the line survives the revalidated row flipping active. */}
      <FormFeedback
        state={state}
        scope={formScope("deactivate", catalog, id)}
      />
      <FormFeedback
        state={state}
        scope={formScope("reactivate", catalog, id)}
      />

      {leaderControls !== null && (
        <>
          {leaderControls}
          <FormFeedback
            state={state}
            scope={formScope("appointLeader", catalog, id)}
          />
          <FormFeedback
            state={state}
            scope={formScope("removeLeader", catalog, id)}
          />
        </>
      )}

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
          <FormFeedback
            state={state}
            scope={formScope("rename", catalog, id)}
            className="sm:col-span-2"
          />
        </form>
      )}
    </li>
  );
}

/** One category: the entry row plus its code and the type it belongs to. */
function CategoryRow({
  entry,
  state,
  formAction,
  lng,
}: {
  entry: CategoryView;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");
  const codeId = useId();
  const nameId = useId();
  const formId = useId();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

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
            <>
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirming(true)}
              >
                {t("dashboard.settings.deactivate")}
              </Button>

              {confirming && (
                <ConfirmDialog
                  title={t("dashboard.settings.deactivateConfirm.title", {
                    name: entry.name,
                  })}
                  description={
                    <p className="text-ink-2 text-sm">
                      {t("dashboard.settings.deactivateConfirm.body")}
                    </p>
                  }
                  onCancel={() => setConfirming(false)}
                >
                  <form
                    action={(formData) => {
                      setConfirming(false);
                      formAction(formData);
                    }}
                    className="flex flex-col gap-3 px-4 py-4 sm:px-5"
                  >
                    <HiddenFields
                      operation="deactivate"
                      catalog="categories"
                      lng={lng}
                      id={entry.id}
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        onClick={() => setConfirming(false)}
                      >
                        {t("dashboard.forms.cancel")}
                      </Button>
                      <DangerButton
                        label={t(
                          "dashboard.settings.deactivateConfirm.confirm",
                        )}
                        pendingLabel={t("dashboard.settings.working")}
                      />
                    </div>
                  </form>
                </ConfirmDialog>
              )}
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
              <SubmitButton
                label={t("dashboard.settings.reactivate")}
                pendingLabel={t("dashboard.settings.working")}
              />
            </form>
          )}
        </div>
      </div>

      {/* Both scopes stay mounted so the line survives the revalidated row flipping active. */}
      <FormFeedback
        state={state}
        scope={formScope("deactivate", "categories", entry.id)}
      />
      <FormFeedback
        state={state}
        scope={formScope("reactivate", "categories", entry.id)}
      />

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
          <FormFeedback
            state={state}
            scope={formScope("rename", "categories", entry.id)}
            className="sm:col-span-3"
          />
        </form>
      )}
    </li>
  );
}

/** Create form at the bottom of a card; a category also asks for its code and type. */
function AddForm({
  catalog,
  state,
  formAction,
  lng,
}: {
  catalog: string;
  state: CatalogActionState;
  formAction: FormAction;
  lng: string;
}) {
  const { t } = useT("app");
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
      <FormFeedback
        state={state}
        scope={formScope("create", catalog)}
        className="sm:basis-full"
      />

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
