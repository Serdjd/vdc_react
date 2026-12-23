"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useState } from "react";
import { Button, SubmitButton } from "@/component/ui/button";
import { Card } from "@/component/ui/card";
import ConfirmDialog from "@/component/ui/confirm-dialog";
import { ErrorBanner } from "@/component/ui/error-banner";
import { StatusLine } from "@/component/ui/status-line";
import { StatusTag, type TagTone } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import {
  type InvitationActionState,
  invitationAction,
} from "./invitation-action";
import { formatDate, type InvitationRow } from "./view";

/** State of the page before any invitation was undone. */
const INITIAL_STATE: InvitationActionState = { status: "idle" };

/** The header cell shared by every column of the desktop table. */
const TH =
  "px-5 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2";

const STATUS_KEY: Record<InvitationRow["status"], string> = {
  PENDING: "dashboard.invitationsPage.statuses.pending",
  ACCEPTED: "dashboard.invitationsPage.statuses.accepted",
  EXPIRED: "dashboard.invitationsPage.statuses.expired",
  REVOKED: "dashboard.invitationsPage.statuses.revoked",
};

/** Each state gets its own tone, always reinforced by the written status. */
const STATUS_TONE: Record<InvitationRow["status"], TagTone> = {
  PENDING: "warn",
  ACCEPTED: "ok",
  EXPIRED: "neutral",
  REVOKED: "danger",
};

/** Only a pending or expired invitation can be undone. */
function canRevoke(row: InvitationRow): boolean {
  return row.status === "PENDING" || row.status === "EXPIRED";
}

/** The accepted date for an accepted invitation, the expiry date otherwise. */
function whenDate(row: InvitationRow, lng: string): string {
  return formatDate(
    row.status === "ACCEPTED"
      ? (row.acceptedAt ?? row.expiresAt)
      : row.expiresAt,
    lng,
  );
}

/** The confirmation or the error of one row, shown only when that row is what was undone. */
function InvitationFeedback({
  state,
  scope,
}: {
  state: InvitationActionState;
  scope: string;
}) {
  const { t } = useT("app");

  if (state.scope !== scope) return null;

  if (state.status === "success") {
    return <StatusLine message={t("dashboard.invitationsPage.revoked")} />;
  }

  if (state.status !== "error") return null;

  return (
    <ErrorBanner
      message={t(`dashboard.forms.errors.${state.code ?? "unknown"}`)}
      detail={state.detail}
    />
  );
}

/**
 * The invitations view: every invitation sent, its state and, for a pending one, the link the
 * invitee still has to use. A pending or expired invitation can be undone behind an explicit
 * confirmation; an accepted or already revoked one cannot.
 */
export default function Invitations({
  rows,
  canManage = false,
}: {
  rows: InvitationRow[] | null;
  /** Only ADMIN and GROUP_LEADER may see the list or undo an invitation. */
  canManage?: boolean;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [state, formAction, pending] = useActionState(
    invitationAction,
    INITIAL_STATE,
  );
  const [confirming, setConfirming] = useState<InvitationRow | null>(null);
  const feedback = pending ? INITIAL_STATE : state;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-ink text-2xl font-semibold">
          {t("dashboard.invitationsPage.title")}
        </h1>
        <p className="text-ink-2 text-sm mt-1">
          {t("dashboard.invitationsPage.subtitle")}
        </p>
      </div>

      {!canManage ? (
        <Card className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          <p>{t("dashboard.invitationsPage.noPermission")}</p>
        </Card>
      ) : rows === null ? (
        <Card className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          <p>{t("dashboard.invitationsPage.unavailable")}</p>
        </Card>
      ) : rows.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-ink-2 sm:px-5">
          <p>{t("dashboard.invitationsPage.empty")}</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Below md each invitation becomes one row with its email, section, status and dates. */}
          <ul className="divide-y divide-border md:hidden">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-ink break-all text-sm font-medium">
                      {row.email ?? "—"}
                    </span>
                    <span className="text-ink-2 text-xs">
                      <span
                        title={
                          row.section ??
                          t("dashboard.invitationsPage.noSection")
                        }
                      >
                        {row.section ?? "—"}
                      </span>
                      {" · "}
                      <span>{formatDate(row.createdAt, lng)}</span>
                      {" · "}
                      <span>{whenDate(row, lng)}</span>
                    </span>
                  </div>
                  <StatusTag
                    label={t(STATUS_KEY[row.status])}
                    tone={STATUS_TONE[row.status]}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {row.status === "PENDING" && (
                    <Link
                      href={`/${lng}/registry?token=${row.token}`}
                      className="text-green rounded text-sm underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                    >
                      {t("dashboard.invitationsPage.registrationLink")}
                    </Link>
                  )}
                  {canRevoke(row) && (
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setConfirming(row)}
                    >
                      {t("dashboard.invitationsPage.revoke")}
                    </Button>
                  )}
                </div>

                <InvitationFeedback
                  state={feedback}
                  scope={`revoke:${row.id}`}
                />
              </li>
            ))}
          </ul>

          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="border-b border-border bg-canvas">
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.email")}
                </th>
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.section")}
                </th>
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.status")}
                </th>
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.created")}
                </th>
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.expires")}
                </th>
                <th scope="col" className={TH}>
                  {t("dashboard.invitationsPage.columns.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-canvas border-b border-border align-top last:border-b-0"
                >
                  <td className="px-5 py-3 align-middle">
                    <span className="text-ink break-all text-sm font-medium">
                      {row.email ?? "—"}
                    </span>
                    <InvitationFeedback
                      state={feedback}
                      scope={`revoke:${row.id}`}
                    />
                  </td>
                  <td className="text-ink-2 px-5 py-3 align-middle">
                    <span
                      title={
                        row.section ?? t("dashboard.invitationsPage.noSection")
                      }
                    >
                      {row.section ?? "—"}
                    </span>
                  </td>
                  <td className="px-5 py-3 align-middle">
                    <StatusTag
                      label={t(STATUS_KEY[row.status])}
                      tone={STATUS_TONE[row.status]}
                    />
                  </td>
                  <td className="text-ink-2 px-5 py-3 align-middle tabular-nums">
                    {formatDate(row.createdAt, lng)}
                  </td>
                  <td className="text-ink-2 px-5 py-3 align-middle tabular-nums">
                    {whenDate(row, lng)}
                  </td>
                  <td className="px-5 py-3 align-middle">
                    <div className="flex flex-wrap items-center gap-2">
                      {row.status === "PENDING" && (
                        <Link
                          href={`/${lng}/registry?token=${row.token}`}
                          className="text-green rounded text-sm underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                        >
                          {t("dashboard.invitationsPage.registrationLink")}
                        </Link>
                      )}
                      {canRevoke(row) && (
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => setConfirming(row)}
                        >
                          {t("dashboard.invitationsPage.revoke")}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {confirming && (
        <ConfirmDialog
          title={t("dashboard.invitationsPage.confirm.title", {
            email: confirming.email ?? "—",
          })}
          description={
            <p className="text-ink-2 text-sm">
              {t("dashboard.invitationsPage.confirm.body", {
                email: confirming.email ?? "—",
              })}
            </p>
          }
          onCancel={() => setConfirming(null)}
        >
          <form
            action={(formData) => {
              setConfirming(null);
              formAction(formData);
            }}
            className="flex flex-col gap-3 px-4 py-4 sm:px-5"
          >
            <input type="hidden" name="id" value={confirming.id} />
            <input type="hidden" name="lng" value={lng} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" onClick={() => setConfirming(null)}>
                {t("dashboard.forms.cancel")}
              </Button>
              <SubmitButton
                variant="danger"
                label={t("dashboard.invitationsPage.confirm.action")}
                pendingLabel={t("dashboard.forms.working")}
              />
            </div>
          </form>
        </ConfirmDialog>
      )}
    </div>
  );
}
