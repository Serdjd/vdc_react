"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useActionState, useEffect, useId, useState } from "react";
import { BackLink } from "@/component/ui/back-link";
import { Button, SubmitButton } from "@/component/ui/button";
import { Card } from "@/component/ui/card";
import { ErrorBanner } from "@/component/ui/error-banner";
import { LABEL_TEXT } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import { StatusTag, Tag, type TagTone } from "@/component/ui/tag";
import { BAND_TIME_ZONE } from "@/lib/api/instant";
import { useT } from "@/lib/i18n/useT";
import { type RehearsalActionState, rehearsalAction } from "./rehearsal-action";
import type {
  RehearsalDetailView,
  RehearsalFace,
  RehearsalMark,
  RehearsalResponse,
  RehearsalRosterRow,
  RehearsalState,
  RehearsalVenueView,
} from "./view";

/** State of each form before it was submitted. */
const INITIAL_STATE: RehearsalActionState = { status: "idle" };

/** Timezone the header prints with, shared with the data layer through a client-safe leaf module. */

/** The codes the action answers with its own copy, under `dashboard.rehearsals.action.*`. */
const VALIDATION_CODES: readonly string[] = [
  "missingId",
  "missingState",
  "missingResponse",
  "missingPersons",
  "missingAttendance",
  "invalidMarks",
];

/** The tone each answer paints; the label is always spelled out next to it (WCAG 1.4.1). */
const RESPONSE_TONE: Record<RehearsalResponse, TagTone> = {
  CONFIRMED: "ok",
  DENIED: "warn",
  INVITED: "neutral",
};

/** The tone each mark paints, `PENDING` included: an unmarked row is not a failed one. */
const MARK_TONE: Record<RehearsalMark, TagTone> = {
  ATTENDED: "ok",
  MISSES: "danger",
  PENDING: "neutral",
};

const STATE_TONE: Record<RehearsalState, TagTone> = {
  SCHEDULED: "neutral",
  IN_PROGRESS: "ok",
  FINALIZED: "neutral",
  CANCELLED: "danger",
};

/** How the note that explains the face of the sheet is painted. */
const MODE_CLASS: Record<RehearsalFace, string> = {
  preview: "border-border-strong bg-canvas",
  live: "border-green bg-green-soft",
  after: "border-ochre-line bg-ochre/10",
  done: "border-border-strong bg-canvas",
};

/** One button of the two-mark control. */
const SEGMENT =
  "inline-flex min-h-11 flex-1 items-center justify-center px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green";

const TH =
  "px-4 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2 sm:px-5";

/**
 * One rehearsal's attendance sheet: the four faces the contract allows, derived and never chosen.
 *
 * The face arrives decided (`RehearsalDetailView.face`), the viewer's permission too
 * (`viewer.mayMark`), and each row arrives with its two acts already split (`response`, `mark`), so
 * this component paints and nothing here re-derives a rule the data layer owns.
 *
 * Three decisions of its own, all of them about state a server render cannot hold:
 *
 * 1. **Only the two marks are written.** The leader's control is Asistió / Faltó; the musician's
 *    answer is a read-only tag beside the name, because `respond` and `takeAttendance` are two
 *    different acts of two different people (S13, S14).
 * 2. **The edits are a delta over what the read carries.** `edits` only holds the rows the leader
 *    touched, so a revalidated read flows into the sheet instead of being frozen in an initial
 *    state, and `Descartar` is simply an empty delta.
 * 3. **Every row travels once.** The hidden `personId` / `stored-<id>` / `mark-<id>` fields are
 *    rendered in one place even though the roster is painted twice — rows below `md`, a real table
 *    from `md` up — because a second copy would post every person twice to a full-list save.
 */
export default function RehearsalSheet({
  detail,
  headingLevel = "h1",
  backLink = false,
}: {
  detail: RehearsalDetailView | null;
  /** Heading level for the title: `h2` when the agenda embeds this sheet under its own page title. */
  headingLevel?: "h1" | "h2";
  /**
   * Paints the back link to the agenda above the sheet.
   *
   * The agenda embeds this same sheet, so the link is opt-in: only the rehearsal's own page asks
   * for it.
   */
  backLink?: boolean;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const [sheetState, sheetAction] = useActionState(
    rehearsalAction,
    INITIAL_STATE,
  );
  const [answerState, answerAction] = useActionState(
    rehearsalAction,
    INITIAL_STATE,
  );
  const [attendanceSaved, setAttendanceSaved] = useState(false);
  const [answerSaved, setAnswerSaved] = useState(false);
  // Only the rows the leader changed: an empty object is "nothing changed yet".
  const [edits, setEdits] = useState<Record<number, RehearsalMark | null>>({});
  const [correcting, setCorrecting] = useState(false);
  const titleId = useId();
  const answerTitleId = useId();

  useEffect(() => {
    setAttendanceSaved(
      sheetState.status === "idle" && sheetState.saved === "attendance",
    );
  }, [sheetState]);

  useEffect(() => {
    setAnswerSaved(
      answerState.status === "idle" && answerState.saved === "response",
    );
  }, [answerState]);

  if (detail === null) {
    return (
      <Card as="section" className="px-5 py-10 text-center">
        <p className="text-ink text-sm">
          {t("dashboard.rehearsals.unavailable")}
        </p>
      </Card>
    );
  }

  const face = detail.face;
  const mayMark = detail.viewer.mayMark;
  // A finalized sheet reopens its two marks only from "Corregir asistencia".
  const editable =
    mayMark &&
    (face === "live" || face === "after" || (face === "done" && correcting));
  // A finalized-but-unrecorded rehearsal proposes the convocation: confirmed as attended, the rest
  // as missed, so the leader only corrects the exceptions.
  const propose = face === "after";
  const showSummary = face === "preview" || face === "done";
  const showMarks = editable || face === "done";
  // A recorded sheet reads its marks; correcting it reopens the two buttons and the answers stay.
  const readOnlyMarks = face === "done" && !correcting;
  // The recorded sheet offers "Corregir asistencia" to whoever may mark it.
  const correctAction = face === "done" && mayMark;
  const roster = detail.roster;
  const when = bandLabels(detail.date, lng);
  const markedCount = roster.filter(
    (row) => markOf(row, edits, propose) !== null,
  ).length;
  const broken = roster.filter(
    (row) => row.response === "CONFIRMED" && row.mark === "MISSES",
  ).length;

  const choose = (personId: number, mark: RehearsalMark | null) => {
    setEdits((current) => ({ ...current, [personId]: mark }));
  };

  const markEveryone = () => {
    const next: Record<number, RehearsalMark | null> = {};

    for (const row of roster) next[row.personId] = "ATTENDED";

    setEdits(next);
  };

  const lead =
    face === "preview"
      ? t("dashboard.rehearsals.panel.preview.lead")
      : face === "live"
        ? t("dashboard.rehearsals.panel.live.lead")
        : face === "after"
          ? t("dashboard.rehearsals.panel.after.lead", {
              date: when?.date ?? detail.date,
            })
          : null;

  const columns = {
    person: t("dashboard.rehearsals.panel.columns.person"),
    answer: t("dashboard.rehearsals.panel.columns.response"),
    mark: t("dashboard.rehearsals.panel.columns.mark"),
  };

  const rosterBlock = (
    <>
      {/* Below md each person is a row of their own; from md up the same rows are a real table. */}
      <ul className="divide-y divide-border md:hidden">
        {roster.map((row) => (
          <li
            key={row.personId}
            className="flex flex-col gap-2 px-4 py-3 sm:px-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-ink truncate text-[15px] font-medium">
                  {row.name}
                </p>
                {readOnlyMarks && (
                  <p className={saidClass(row)}>
                    {t(responseKey(row.response))}
                  </p>
                )}
              </div>
              {readOnlyMarks ? (
                <MarkTag
                  mark={row.mark}
                  label={t(`dashboard.rehearsals.attendance.${row.mark}`)}
                />
              ) : (
                <Tag
                  tone={row.response ? RESPONSE_TONE[row.response] : "neutral"}
                >
                  {t(responseKey(row.response))}
                </Tag>
              )}
            </div>

            {editable && (
              <MarkControl
                label={t("dashboard.rehearsals.markLabel", { name: row.name })}
                attended={t("dashboard.rehearsals.attendance.ATTENDED")}
                missed={t("dashboard.rehearsals.attendance.MISSES")}
                value={markOf(row, edits, propose)}
                onChoose={(mark) =>
                  choose(
                    row.personId,
                    markOf(row, edits, propose) === mark ? null : mark,
                  )
                }
              />
            )}
          </li>
        ))}
      </ul>

      <table className="hidden w-full text-sm md:table">
        <thead>
          <tr className="border-b border-border bg-canvas">
            <th scope="col" className={TH}>
              {columns.person}
            </th>
            {!readOnlyMarks && (
              <th scope="col" className={TH}>
                {columns.answer}
              </th>
            )}
            {showMarks && (
              <th scope="col" className={`${TH} text-right`}>
                {columns.mark}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {roster.map((row) => (
            <tr
              key={row.personId}
              className="border-b border-border last:border-b-0"
            >
              <td className="px-4 py-3 align-middle sm:px-5">
                <span className="text-ink font-medium">{row.name}</span>
                {readOnlyMarks && (
                  <span className={`block ${saidClass(row)}`}>
                    {t(responseKey(row.response))}
                  </span>
                )}
              </td>
              {!readOnlyMarks && (
                <td className="px-4 py-3 align-middle sm:px-5">
                  <Tag
                    tone={
                      row.response ? RESPONSE_TONE[row.response] : "neutral"
                    }
                  >
                    {t(responseKey(row.response))}
                  </Tag>
                </td>
              )}
              {showMarks && (
                <td
                  className={`px-4 py-3 align-middle sm:px-5 ${editable ? "" : "text-right"}`}
                >
                  {editable ? (
                    <MarkControl
                      label={t("dashboard.rehearsals.markLabel", {
                        name: row.name,
                      })}
                      attended={t("dashboard.rehearsals.attendance.ATTENDED")}
                      missed={t("dashboard.rehearsals.attendance.MISSES")}
                      value={markOf(row, edits, propose)}
                      onChoose={(mark) =>
                        choose(
                          row.personId,
                          markOf(row, edits, propose) === mark ? null : mark,
                        )
                      }
                    />
                  ) : (
                    <MarkTag
                      mark={row.mark}
                      label={t(`dashboard.rehearsals.attendance.${row.mark}`)}
                    />
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );

  const Heading = headingLevel;

  const sheetFailure =
    sheetState.status === "error" ? (
      <ErrorBanner
        message={failureText(t, sheetState)}
        detail={sheetState.detail}
      />
    ) : null;

  return (
    <div className="flex flex-col gap-6">
      {backLink && (
        <BackLink
          href={`/${lng}/dashboard/rehearsals`}
          label={t("dashboard.rehearsals.back")}
        />
      )}
      <Card as="section" aria-labelledby={titleId} className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Heading id={titleId} className="text-ink text-xl font-semibold">
              {detail.title}
            </Heading>
            {mayMark && (
              <Link
                href={`/${lng}/dashboard/rehearsals/${detail.id}/edit`}
                className="text-green inline-flex min-h-11 items-center rounded px-1 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
              >
                {t("dashboard.rehearsals.edit")}
              </Link>
            )}
          </div>
          {detail.comment && (
            <p className="text-ink-2 text-sm">{detail.comment}</p>
          )}
          <p className="text-ink-2 font-mono text-xs tabular-nums">
            {[
              when?.date ?? detail.date,
              when?.time,
              detail.duration ? `${detail.duration.slice(0, 5)} h` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {detail.venue && <VenueLink venue={detail.venue} />}
          <div className="flex flex-wrap items-center gap-2">
            <StatusTag
              label={t(`dashboard.rehearsals.state.${detail.state}`)}
              tone={STATE_TONE[detail.state]}
            />
            {face === "after" && (
              <Tag tone="warn">
                {t("dashboard.rehearsals.panel.notRecorded")}
              </Tag>
            )}
            {face === "done" && (
              <Tag tone="ok">{t("dashboard.rehearsals.panel.recorded")}</Tag>
            )}
            {!mayMark && (
              <Tag>{t("dashboard.rehearsals.empty.readOnlyTag")}</Tag>
            )}
            <Tag>
              {t("dashboard.rehearsals.panel.convoked", {
                count: detail.counters.convoked,
              })}
            </Tag>
          </div>
        </div>

        <p
          className={`mx-4 my-3 border-l-2 px-3 py-2 text-sm text-ink sm:mx-5 ${MODE_CLASS[face]}`}
        >
          {lead && <b className="font-semibold">{lead} </b>}
          {t(`dashboard.rehearsals.panel.${face}.body`)}
        </p>

        {roster.length === 0 ? (
          <div className="flex flex-col gap-1 px-4 py-6 sm:px-5">
            <p className="text-ink text-sm font-medium">
              {t("dashboard.rehearsals.empty.peopleTitle")}
            </p>
            <p className="text-ink-2 text-sm">
              {t("dashboard.rehearsals.empty.peopleBody")}
            </p>
          </div>
        ) : (
          <>
            {showSummary ? (
              <div className="flex flex-wrap gap-6 px-4 pb-3 sm:px-5">
                {summaryFigures(detail).map((figure) => (
                  <div key={figure.key} className="flex flex-col">
                    <span className="text-ink text-xl font-semibold tabular-nums">
                      {figure.value}
                    </span>
                    <span className={LABEL_TEXT}>
                      {t(figure.key, { count: figure.value })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              editable && (
                <div className="flex flex-col gap-1 px-4 pb-3 sm:px-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-ink-2 text-xs">
                      {propose
                        ? t("dashboard.rehearsals.panel.progress.proposed")
                        : t("dashboard.rehearsals.panel.progress.marked")}
                    </span>
                    <span className="text-ink text-xs font-medium tabular-nums">
                      {t("dashboard.rehearsals.panel.progress.count", {
                        done: markedCount,
                        total: roster.length,
                      })}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={roster.length}
                    aria-valuenow={markedCount}
                    aria-label={t("dashboard.rehearsals.panel.progress.marked")}
                    className="h-1.5 overflow-hidden rounded-full bg-border"
                  >
                    <span
                      className={`block h-full rounded-full ${propose ? "bg-ochre-line" : "bg-green"}`}
                      style={{
                        width: `${(markedCount / roster.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )
            )}

            {!editable && !mayMark && (
              <div className="mx-4 mb-3 flex flex-col gap-1 rounded-card border border-border bg-canvas px-4 py-3 sm:mx-5">
                <p className="text-ink text-sm font-medium">
                  {t("dashboard.rehearsals.empty.readOnlyTitle")}
                </p>
                <p className="text-ink-2 text-sm">
                  {t("dashboard.rehearsals.empty.readOnlyBody")}
                </p>
              </div>
            )}

            {editable && (
              <div className="flex px-4 pb-2 sm:px-5">
                <Button
                  type="button"
                  onClick={propose ? () => setEdits({}) : markEveryone}
                >
                  {propose
                    ? t("dashboard.rehearsals.panel.actions.repropose")
                    : t("dashboard.rehearsals.panel.actions.markAll")}
                </Button>
              </div>
            )}

            {editable ? (
              <form
                action={sheetAction}
                onSubmit={() => setAttendanceSaved(false)}
                className="flex flex-col"
              >
                <input type="hidden" name="operation" value="attendance" />
                <input type="hidden" name="lng" value={lng} />
                <input type="hidden" name="id" value={detail.id} />
                {/* One row, one set of fields: the roster is painted twice, this is not. */}
                {roster.map((row) => (
                  <div key={row.personId}>
                    <input type="hidden" name="personId" value={row.personId} />
                    <input
                      type="hidden"
                      name={`stored-${row.personId}`}
                      value={row.mark}
                    />
                    <input
                      type="hidden"
                      name={`mark-${row.personId}`}
                      value={
                        markOf(row, edits, propose) ??
                        (row.personId in edits ? "PENDING" : "")
                      }
                    />
                  </div>
                ))}

                {rosterBlock}

                <div className="flex flex-col gap-3 border-t border-border bg-canvas px-4 py-3 sm:px-5">
                  {sheetFailure}
                  <div className="flex flex-wrap items-center gap-2">
                    <SubmitButton
                      label={
                        correcting
                          ? t("dashboard.rehearsals.correct.save")
                          : propose
                            ? t("dashboard.rehearsals.panel.actions.register")
                            : t("dashboard.rehearsals.panel.actions.save")
                      }
                      pendingLabel={t("dashboard.forms.working")}
                      variant="solid"
                      className="w-full sm:w-auto"
                    />
                    <Button
                      type="button"
                      onClick={() => {
                        setEdits({});
                        setCorrecting(false);
                      }}
                    >
                      {correcting
                        ? t("dashboard.rehearsals.correct.discard")
                        : t("dashboard.rehearsals.panel.actions.discard")}
                    </Button>
                  </div>
                  <StatusLine
                    message={
                      attendanceSaved
                        ? t("dashboard.rehearsals.attendance.saved")
                        : null
                    }
                  />
                  <p
                    className={`text-xs ${propose || correcting ? "text-ochre" : "text-ink-2"}`}
                  >
                    {correcting
                      ? t("dashboard.rehearsals.correct.note")
                      : propose
                        ? t("dashboard.rehearsals.panel.notes.proposal")
                        : t("dashboard.rehearsals.panel.notes.saveAll")}
                  </p>
                </div>
              </form>
            ) : (
              <>
                {rosterBlock}
                {/* A read-only sheet only keeps a foot when it has something true to say. */}
                {(correctAction || face === "preview" || broken > 0) && (
                  <div className="flex flex-col gap-3 border-t border-border bg-canvas px-4 py-3 sm:px-5">
                    {correctAction && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          onClick={() => setCorrecting(true)}
                        >
                          {t("dashboard.rehearsals.panel.actions.correct")}
                        </Button>
                      </div>
                    )}
                    {face === "preview" && (
                      <p className="text-ink-2 text-xs">
                        {t("dashboard.rehearsals.panel.previewNote")}
                      </p>
                    )}
                    {face === "done" && broken > 0 && (
                      <p className="text-ochre text-xs">
                        {t("dashboard.rehearsals.panel.notes.broken", {
                          count: broken,
                          confirmed: detail.counters.confirmed,
                        })}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Card>

      {detail.viewer.convoked && (
        <Card
          as="section"
          aria-labelledby={answerTitleId}
          className="flex flex-col gap-3 p-4 sm:p-5"
        >
          <h2 id={answerTitleId} className="text-ink text-base font-medium">
            {t("dashboard.rehearsals.answer.label")}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Tag
              tone={
                detail.viewer.response
                  ? RESPONSE_TONE[detail.viewer.response]
                  : "neutral"
              }
            >
              {t(responseKey(detail.viewer.response))}
            </Tag>
          </div>
          <p className="text-ink-2 text-xs">
            {t("dashboard.rehearsals.answer.note")}
          </p>

          <ErrorBanner
            message={
              answerState.status === "error"
                ? failureText(t, answerState)
                : null
            }
            detail={answerState.detail}
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {(["CONFIRMED", "DENIED"] as const).map((answer) => (
              <form
                key={answer}
                action={answerAction}
                onSubmit={() => setAnswerSaved(false)}
              >
                <input type="hidden" name="operation" value="respond" />
                <input type="hidden" name="lng" value={lng} />
                <input type="hidden" name="id" value={detail.id} />
                <input type="hidden" name="response" value={answer} />
                <SubmitButton
                  label={
                    answer === "CONFIRMED"
                      ? t("dashboard.rehearsals.answer.cardConfirm")
                      : t("dashboard.rehearsals.answer.cardDecline")
                  }
                  pendingLabel={t("dashboard.forms.working")}
                  variant={answer === "CONFIRMED" ? "solid" : "tint"}
                  className="w-full sm:w-auto"
                />
              </form>
            ))}
          </div>
          <StatusLine
            message={
              answerSaved ? t("dashboard.rehearsals.answer.saved") : null
            }
          />
        </Card>
      )}
    </div>
  );
}

/** The two marks the leader may record, as a pair of pressed-state buttons. */
function MarkControl({
  label,
  attended,
  missed,
  value,
  onChoose,
}: {
  label: string;
  attended: string;
  missed: string;
  value: RehearsalMark | null;
  onChoose: (mark: RehearsalMark) => void;
}) {
  return (
    <fieldset className="flex w-full min-w-0 overflow-hidden rounded-field border border-border-strong bg-surface">
      <legend className="sr-only">{label}</legend>
      <button
        type="button"
        aria-pressed={value === "ATTENDED"}
        onClick={() => onChoose("ATTENDED")}
        className={`${SEGMENT} ${value === "ATTENDED" ? "bg-green text-white" : "text-ink-2 hover:bg-canvas"}`}
      >
        {attended}
      </button>
      <button
        type="button"
        aria-pressed={value === "MISSES"}
        onClick={() => onChoose("MISSES")}
        className={`${SEGMENT} border-l border-border-strong ${value === "MISSES" ? "bg-danger text-white" : "text-ink-2 hover:bg-canvas"}`}
      >
        {missed}
      </button>
    </fieldset>
  );
}

/** One recorded mark, read-only. */
function MarkTag({ mark, label }: { mark: RehearsalMark; label: string }) {
  return <Tag tone={MARK_TONE[mark]}>{label}</Tag>;
}

/**
 * The venue, as a button that opens the device's maps app (S12: no embedded map).
 *
 * The link is a maps URL, not a `geo:` URI: iOS Safari does not handle `geo:` at all, so the button
 * did nothing on an iPhone. A maps URL is a universal link — the installed app opens where there is
 * one, the browser everywhere else — and it keeps the coordinates as `latitude,longitude`, which is
 * the order Google and Apple both read.
 */
function VenueLink({ venue }: { venue: RehearsalVenueView }) {
  const { t } = useT("app");
  const point = venue.point;
  const className =
    "text-ink inline-flex min-h-11 items-center gap-1.5 self-start rounded-field border border-border-strong bg-surface px-2.5 text-xs transition-colors hover:bg-green-soft hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green";

  if (point === null) {
    return <p className="text-ink-2 text-xs">{venue.name}</p>;
  }

  return (
    <a
      href={`https://maps.google.com/?q=${point.latitude},${point.longitude}`}
      target="_blank"
      rel="noreferrer"
      title={t("dashboard.rehearsals.openLocation")}
      aria-label={`${t("dashboard.rehearsals.openLocation")}: ${venue.name}`}
      className={className}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 14s4.5-4.2 4.5-7.5A4.5 4.5 0 0 0 3.5 6.5C3.5 9.8 8 14 8 14z"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <circle
          cx="8"
          cy="6.5"
          r="1.6"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
      {venue.name}
    </a>
  );
}

/** The mark a row shows when the leader changed nothing: the stored one, or the proposal. */
function markOf(
  row: RehearsalRosterRow,
  edits: Record<number, RehearsalMark | null>,
  propose: boolean,
): RehearsalMark | null {
  if (row.personId in edits) return edits[row.personId];
  if (row.mark !== "PENDING") return row.mark;
  if (!propose) return null;

  return row.response === "CONFIRMED" ? "ATTENDED" : "MISSES";
}

/** The copy key of an answer, `null` reading as never answered. */
function responseKey(response: RehearsalResponse | null): string {
  return `dashboard.rehearsals.response.${response ?? "UNANSWERED"}`;
}

/** The said line is tinted only when an answer and its mark disagree. */
function saidClass(row: RehearsalRosterRow): string {
  return row.response === "CONFIRMED" && row.mark === "MISSES"
    ? "text-danger text-xs"
    : "text-ink-2 text-xs";
}

/** The banner copy of a rejected write: the action's own code first, then the shared ones. */
function failureText(
  t: (key: string) => string,
  state: RehearsalActionState,
): string | null {
  if (state.status !== "error") return null;

  const code = state.code ?? "unknown";

  return VALIDATION_CODES.some((known) => known === code)
    ? t(`dashboard.rehearsals.action.${code}`)
    : t(`dashboard.forms.errors.${code}`);
}

/**
 * The figures the face shows: who is coming before, what happened after.
 *
 * The keys under `panel.summary` carry their plural variants where they need one, so `count` is
 * always passed and the base key answers for the labels that have no variants.
 */
function summaryFigures(
  detail: RehearsalDetailView,
): { key: string; value: number }[] {
  const counters = detail.counters;

  if (detail.face === "done") {
    const figures = [
      {
        key: "dashboard.rehearsals.panel.summary.attended",
        value: counters.attended,
      },
      {
        key: "dashboard.rehearsals.panel.summary.missed",
        value: counters.missed,
      },
    ];

    return counters.unmarked > 0
      ? [
          ...figures,
          {
            key: "dashboard.rehearsals.panel.summary.unmarked",
            value: counters.unmarked,
          },
        ]
      : figures;
  }

  return [
    {
      key: "dashboard.rehearsals.panel.summary.going",
      value: counters.confirmed,
    },
    {
      key: "dashboard.rehearsals.panel.summary.notGoing",
      value: counters.denied,
    },
    {
      key: "dashboard.rehearsals.panel.summary.unanswered",
      value: counters.unanswered,
    },
  ];
}

/** The band's wall clock of an instant, split into the two labels the header prints. */
function bandLabels(
  instant: string,
  lng: string,
): { date: string; time: string } | null {
  const millis = Date.parse(instant);

  if (Number.isNaN(millis)) return null;

  const at = new Date(millis);
  const zone = { timeZone: BAND_TIME_ZONE } as const;

  return {
    date: new Intl.DateTimeFormat(lng, {
      ...zone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(at),
    time: new Intl.DateTimeFormat(lng, {
      ...zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(at),
  };
}
