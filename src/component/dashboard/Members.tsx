"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Avatar } from "@/component/ui/avatar";
import { Button, SubmitButton } from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import {
  Field,
  LABEL_TEXT,
  SearchField,
  TextInput,
} from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import TagEditor from "@/component/ui/TagEditor";
import { StatusTag, Tag } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type InviteActionState, inviteAction } from "./invite-action";
import { type MemberActionState, memberAction } from "./member-action";
import type { MemberFormOptions, MemberRow, Option } from "./view";

const ALL = "all";

/** Which panel of the page is open: at most one of the two at a time. */
type OpenPanel = "none" | "create" | "invite";

/** State of the page before the form was submitted. */
const INITIAL_STATE: MemberActionState = { status: "idle" };

/** State of the invite form before it was submitted. */
const INVITE_INITIAL_STATE: InviteActionState = { status: "idle" };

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

/** The form of the invite panel: it shows the issued link or a fresh invite form. */
function InviteForm({
  lng,
  groups,
  onInviteAnother,
  onPendingChange,
}: {
  lng: string;
  groups: Option[];
  onInviteAnother: () => void;
  /** Tells the panel whether the invitation is in flight, so Escape cannot close it mid-action. */
  onPendingChange: (pending: boolean) => void;
}) {
  const { t } = useT("app");
  const emailId = useId();
  const groupId = useId();
  const [state, formAction, isPending] = useActionState(
    inviteAction,
    INVITE_INITIAL_STATE,
  );

  useEffect(() => {
    onPendingChange(isPending);
  }, [isPending, onPendingChange]);

  useEffect(() => {
    return () => onPendingChange(false);
  }, [onPendingChange]);

  return (
    <>
      <ErrorBanner
        message={
          state.status === "error"
            ? t(`dashboard.forms.errors.${state.code ?? "unknown"}`)
            : null
        }
        detail={state.detail}
      />

      {/* The backend re-issues the same pending invitation for the same email and section, so a
          lost answer is recoverable by sending it again instead of losing the link. */}
      {state.status === "error" && state.code === "offline" && (
        <p className="text-ink-2 text-sm">
          {t("dashboard.forms.invite.offlineHint")}
        </p>
      )}

      {state.status === "success" && state.token ? (
        <div className="flex flex-col gap-2">
          <p className="text-ink text-sm">
            {t("dashboard.forms.invite.sent", {
              email: state.inviteeMail ?? "",
            })}
          </p>
          <p className="text-ink-2 text-sm">
            {t("dashboard.forms.invite.linkHint")}
          </p>
          <a
            href={`/${lng}/registry?token=${state.token}`}
            className="text-green w-fit break-all text-sm underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
          >
            {`/${lng}/registry?token=${state.token}`}
          </a>
          <div>
            <Button
              type="button"
              onClick={onInviteAnother}
              className="w-full sm:w-auto"
            >
              {t("dashboard.forms.invite.again")}
            </Button>
          </div>
        </div>
      ) : (
        <form action={formAction} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={emailId} label={t("dashboard.forms.invite.email")}>
              <TextInput
                id={emailId}
                name="email"
                type="email"
                required
                maxLength={254}
                placeholder={t("dashboard.forms.invite.emailPlaceholder")}
              />
            </Field>

            <Field id={groupId} label={t("dashboard.forms.member.group")}>
              <CustomSelect
                id={groupId}
                name="groupId"
                label={t("dashboard.forms.member.group")}
                placeholder={t("dashboard.forms.member.groupPlaceholder")}
                noOptionsLabel={t("dashboard.forms.member.noGroups")}
                required
                requiredMessage={t("dashboard.forms.member.groupPlaceholder")}
                defaultValue=""
                disabled={groups.length === 0}
                options={groups.map((option) => ({
                  value: String(option.id),
                  label: option.label,
                }))}
              />
            </Field>
          </div>

          <div>
            <SubmitButton
              label={t("dashboard.forms.invite.submit")}
              pendingLabel={t("dashboard.forms.working")}
            />
          </div>
        </form>
      )}
    </>
  );
}

/**
 * The invite panel of the Members page.
 *
 * It is mounted only while the panel is open, so closing it discards the action state of the last
 * invitation; `InviteForm` is keyed by an attempt counter so inviting another person also starts
 * from a fresh form instead of the previous link.
 */
function InvitePanel({
  id,
  lng,
  groups,
  onPendingChange,
}: {
  id: string;
  lng: string;
  groups: Option[];
  onPendingChange: (pending: boolean) => void;
}) {
  const { t } = useT("app");
  const titleId = useId();
  const [attempt, setAttempt] = useState(0);

  return (
    <Card
      as="section"
      id={id}
      aria-labelledby={titleId}
      className="flex flex-col gap-4 p-4 sm:p-5"
    >
      <h2 id={titleId} className="text-ink text-base font-medium">
        {t("dashboard.forms.invite.title")}
      </h2>

      <InviteForm
        key={attempt}
        lng={lng}
        groups={groups}
        onInviteAnother={() => setAttempt((count) => count + 1)}
        onPendingChange={onPendingChange}
      />
    </Card>
  );
}

/** Members list: search, group filter and what each member holds today. */
export default function Members({
  rows,
  options,
  canInvite = false,
}: {
  rows: MemberRow[] | null;
  options: MemberFormOptions;
  /** Only ADMIN and GROUP_LEADER may invite: the backend refuses anyone else with a 403. */
  canInvite?: boolean;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const searchId = useId();
  const panelId = useId();
  const panelTitleId = useId();
  const nameId = useId();
  const groupId = useId();
  const phoneId = useId();
  const invitePanelId = useId();
  const newButtonRef = useRef<HTMLButtonElement>(null);
  const inviteButtonRef = useRef<HTMLButtonElement>(null);

  const [group, setGroup] = useState(ALL);
  const [search, setSearch] = useState("");
  const [state, formAction, pending] = useActionState(
    memberAction,
    INITIAL_STATE,
  );
  // A new submission clears whatever the previous one left behind, and only the create form
  // (the one this page owns) reads its confirmation or its error.
  const feedback = !pending && state.scope === "create" ? state : INITIAL_STATE;
  // One exclusive panel at a time, with one Escape listener: opening either closes the other and a
  // single keydown closes the open panel, handing focus back to the button that opened it.
  const [openPanel, setOpenPanel] = useState<OpenPanel>("none");
  const [invitePending, setInvitePending] = useState(false);

  useEffect(() => {
    if (openPanel === "none") return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // An invitation already in flight keeps its panel: closing it would throw away the link the
      // backend issued for an accepted invitation.
      if (openPanel === "invite" && invitePending) return;

      setOpenPanel("none");

      if (openPanel === "invite") inviteButtonRef.current?.focus();
      else newButtonRef.current?.focus();
    }

    document.addEventListener("keydown", closeOnEscape);

    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [openPanel, invitePending]);

  const available = rows ?? [];
  const activeGroups = options.groups.filter((option) => !option.inactive);
  const groupOptions = [
    { value: ALL, label: t("dashboard.membersPage.filters.allGroups") },
    ...distinct(available.map((row) => row.group)).map((value) => ({
      value,
      label: value,
    })),
  ];

  const needle = search.trim().toLowerCase();
  const needleDigits = needle.replace(/\D/g, "");
  const filtered = available.filter((row) => {
    if (group !== ALL && row.group !== group) return false;
    if (!needle) return true;

    const phone = row.phone ?? "";

    return (
      row.name.toLowerCase().includes(needle) ||
      row.tags.some((tag) => tag.toLowerCase().includes(needle)) ||
      row.playedInstrumentTypes.some((type) =>
        type.toLowerCase().includes(needle),
      ) ||
      row.group.toLowerCase().includes(needle) ||
      phone.toLowerCase().includes(needle) ||
      (needleDigits !== "" && phone.replace(/\D/g, "").includes(needleDigits))
    );
  });

  const filtersActive = search.trim() !== "" || group !== ALL;

  function clearFilters() {
    setSearch("");
    setGroup(ALL);
  }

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
        {/* The actions sit under the title below sm, where the thumb reaches them. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {canInvite && (
            <Button
              ref={inviteButtonRef}
              type="button"
              aria-expanded={openPanel === "invite"}
              aria-controls={invitePanelId}
              onClick={() =>
                setOpenPanel((current) =>
                  current === "invite" ? "none" : "invite",
                )
              }
              className="w-full sm:w-auto"
            >
              {t("dashboard.forms.invite.button")}
            </Button>
          )}
          <Button
            ref={newButtonRef}
            type="button"
            aria-expanded={openPanel === "create"}
            aria-controls={panelId}
            onClick={() =>
              setOpenPanel((current) =>
                current === "create" ? "none" : "create",
              )
            }
            className="w-full sm:w-auto"
          >
            {t("dashboard.forms.member.new")}
          </Button>
        </div>
      </div>

      {canInvite && openPanel === "invite" && (
        <InvitePanel
          id={invitePanelId}
          lng={lng}
          groups={activeGroups}
          onPendingChange={setInvitePending}
        />
      )}

      {openPanel === "create" && (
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
              feedback.status === "error"
                ? t(`dashboard.forms.errors.${feedback.code ?? "unknown"}`)
                : null
            }
            detail={feedback.detail}
          />
          <StatusLine
            message={
              feedback.status === "success" ? t("dashboard.forms.saved") : null
            }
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
                <CustomSelect
                  id={groupId}
                  name="groupId"
                  label={t("dashboard.forms.member.group")}
                  placeholder={t("dashboard.forms.member.groupPlaceholder")}
                  noOptionsLabel={t("dashboard.forms.member.noGroups")}
                  required
                  requiredMessage={t("dashboard.forms.member.groupPlaceholder")}
                  defaultValue=""
                  disabled={options.groups.length === 0}
                  options={options.groups
                    .filter((option) => !option.inactive)
                    .map((option) => ({
                      value: String(option.id),
                      label: option.label,
                    }))}
                />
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

            {/* Both multi-value fields are tag editors: chips plus a catalog picker, no checkboxes.
                They still declare their section markers: `member-action` reads the posted ids only
                for a section that announced itself, so a create form without them would drop what
                the user picked and store the member with no tags and no instruments. */}
            <div className="grid gap-4 sm:grid-cols-2">
              <TagEditor
                name="tagIds"
                sectionMarker={{ name: "tagSection" }}
                label={t("dashboard.forms.member.tags")}
                addLabel={t("dashboard.forms.addTag")}
                removeLabel={(tagName) =>
                  t("dashboard.forms.removeTagLabel", { name: tagName })
                }
                emptyCatalogLabel={t("dashboard.forms.member.noTags")}
                options={options.tags
                  .filter((option) => !option.inactive)
                  .map((option) => ({ id: option.id, name: option.label }))}
                defaultSelected={[]}
              />

              <TagEditor
                name="playedInstrumentTypeIds"
                sectionMarker={{ name: "playedSection" }}
                label={t("dashboard.forms.member.played")}
                addLabel={t("dashboard.forms.addPlayed")}
                removeLabel={(tagName) =>
                  t("dashboard.forms.removeTagLabel", { name: tagName })
                }
                emptyCatalogLabel={t("dashboard.forms.member.noPlayed")}
                options={options.playedInstrumentTypes
                  .filter((option) => !option.inactive)
                  .map((option) => ({ id: option.id, name: option.label }))}
                defaultSelected={[]}
              />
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

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SearchField
          id={searchId}
          label={t("dashboard.membersPage.searchLabel")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("dashboard.membersPage.search")}
          className="w-full sm:w-64"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <CustomSelect
            value={group}
            onChange={setGroup}
            label={t("dashboard.membersPage.filters.group")}
            options={groupOptions}
            placeholder={t("dashboard.membersPage.filters.group")}
            className="w-full sm:w-56"
          />
          {filtersActive && (
            <Button
              type="button"
              onClick={clearFilters}
              className="w-full sm:w-auto"
            >
              {t("dashboard.membersPage.clearFilters")}
            </Button>
          )}
        </div>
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
        ) : rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
            {t("dashboard.membersPage.emptyAll")}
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
                    <Avatar
                      id={row.id}
                      name={row.name}
                      photoPath={row.photoPath}
                      className="size-9 text-xs"
                    />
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
                      <div className="flex items-center gap-3">
                        <Avatar
                          id={row.id}
                          name={row.name}
                          photoPath={row.photoPath}
                          className="size-8 text-xs"
                        />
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
                      </div>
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
