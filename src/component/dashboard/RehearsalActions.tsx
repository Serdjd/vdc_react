"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button, SubmitButton } from "@/component/ui/button";
import { Card } from "@/component/ui/card";
import { ConfirmDialog } from "@/component/ui/confirm-dialog";
import { ErrorBanner } from "@/component/ui/error-banner";
import { LABEL_TEXT, SearchField } from "@/component/ui/field";
import { StatusLine } from "@/component/ui/status-line";
import { StatusTag, Tag, type TagTone } from "@/component/ui/tag";
import { BAND_TIME_ZONE } from "@/lib/api/instant";
import { useT } from "@/lib/i18n/useT";
import {
  type ConvocationDelta,
  type RehearsalActionState,
  rehearsalAction,
} from "./rehearsal-action";
import type {
  Option,
  RehearsalDetailView,
  RehearsalResponse,
  RehearsalState,
} from "./view";

/** State of each form before it was submitted. */
const INITIAL_STATE: RehearsalActionState = { status: "idle" };

/** Which sheet is on top of the detail. */
type OpenSheet = "convocation" | "delete" | null;

/** The codes the action answers with its own copy, under `dashboard.rehearsals.action.*`. */
const VALIDATION_CODES: readonly string[] = [
  "missingId",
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

const STATE_TONE: Record<RehearsalState, TagTone> = {
  SCHEDULED: "neutral",
  IN_PROGRESS: "ok",
  FINALIZED: "neutral",
  CANCELLED: "danger",
};

/** A square control of one row: the ✕ that takes someone out and the + that adds them. */
const ROW_CONTROL = "h-9 w-9 shrink-0 px-0";

/**
 * The two writes of a rehearsal that are not marks: the hand-picked convocation (S7) and the
 * deletion with an explicit confirmation (S10).
 *
 * Three decisions it holds:
 *
 * 1. **The convocation is edited as a delta.** `added` and `removed` hold only the persons the
 *    leader touched, so the buttons keep their place and the same control undoes a change, and the
 *    form posts nothing but that delta through one `operation=convocation` write.
 * 2. **Both sheets are the leader's.** `detail.viewer.mayMark` is the permission `takeAttendance`
 *    enforces, and the contract exposes no other one for `addRehearsalMembers` /
 *    `deleteRehearsal`, so the same flag gates all of it: a viewer who cannot mark sees no trigger.
 * 3. **Nothing is swallowed.** A refused write stays inside the sheet it came from, with the shared
 *    `ErrorBanner` and the backend message as detail; a delete that did run leaves for the agenda
 *    instead of painting a rehearsal the backend already erased, and it replaces the history entry
 *    so Back does not return to the dead route.
 */
export default function RehearsalActions({
  detail,
  candidates,
}: {
  detail: RehearsalDetailView | null;
  /** The persons still out of the rehearsal, as the picker read them; `null` when that read failed. */
  candidates: readonly Option[] | null;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const router = useRouter();

  const [open, setOpen] = useState<OpenSheet>(null);
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<number[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [applied, setApplied] = useState<ConvocationDelta | null>(null);

  const [convocationState, convocationAction] = useActionState(
    rehearsalAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction] = useActionState(
    rehearsalAction,
    INITIAL_STATE,
  );

  const convocationTitleId = useId();
  const searchId = useId();

  const agenda = `/${lng}/dashboard/rehearsals`;

  // An applied convocation confirms its delta and puts the sheet away: the action revalidated the
  // detail, so the rows the leader sees next are the ones the backend kept.
  useEffect(() => {
    if (convocationState.status !== "idle") return;
    if (convocationState.applied === undefined) return;

    setApplied(convocationState.applied);
    setAdded([]);
    setRemoved([]);
    setQuery("");
    setOpen(null);
  }, [convocationState]);

  // A delete ends on the agenda for the same reason: the route underneath no longer exists.
  useEffect(() => {
    if (deleteState.status !== "idle") return;
    if (deleteState.rehearsalId === undefined) return;

    router.replace(agenda);
  }, [deleteState, agenda, router]);

  if (detail === null || !detail.viewer.mayMark) return null;

  const roster = detail.roster;
  const available = candidates ?? [];
  const needle = query.trim().toLocaleLowerCase();
  const matches = (name: string) =>
    needle === "" || name.toLocaleLowerCase().includes(needle);

  const invitedRows = roster.filter((row) => matches(row.name));
  const availableRows = available.filter((option) => matches(option.label));
  const noMatches =
    needle !== "" && invitedRows.length === 0 && availableRows.length === 0;

  const changed = added.length > 0 || removed.length > 0;
  const when = bandLabels(detail.date, lng);
  const duration = `${detail.duration.slice(0, 5)} h`;
  const pending = deltaText(t, added.length, removed.length);
  const convocationFailure = failureText(t, convocationState);
  const deleteFailure = failureText(t, deleteState);

  const toggle = (
    list: number[],
    set: (next: number[]) => void,
    id: number,
  ) => {
    set(list.includes(id) ? list.filter((one) => one !== id) : [...list, id]);
  };

  return (
    <Card
      as="section"
      aria-label={t("dashboard.rehearsals.convocation.title")}
      className="flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => setOpen("convocation")}>
          {t("dashboard.rehearsals.convocation.title")}
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => setOpen("delete")}
        >
          {t("dashboard.rehearsals.remove.action")}
        </Button>
      </div>

      {applied !== null && (
        <StatusLine message={deltaText(t, applied.added, applied.removed)} />
      )}

      {open === "convocation" && (
        <Sheet titleId={convocationTitleId} onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:px-5">
            <h2
              id={convocationTitleId}
              className="text-ink text-lg font-semibold"
            >
              {t("dashboard.rehearsals.convocation.title")}
            </h2>
            <p className="text-ink-2 font-mono text-xs tabular-nums">
              {[when?.date ?? detail.date, when?.time, detail.title]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Tag>
                {t("dashboard.rehearsals.convocation.groups", {
                  count: detail.groupIds.length,
                })}
              </Tag>
              <Tag tone="ok">
                {t("dashboard.rehearsals.panel.convoked", {
                  count: detail.counters.convoked,
                })}
              </Tag>
            </div>
          </div>

          <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
            <SearchField
              id={searchId}
              label={t("dashboard.rehearsals.convocation.searchLabel")}
              placeholder={t(
                "dashboard.rehearsals.convocation.searchPlaceholder",
              )}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            {noMatches ? (
              <div className="flex flex-col items-start gap-1 rounded-card border border-dashed border-border-strong px-4 py-5">
                <p className="text-ink text-sm font-medium">
                  {t("dashboard.rehearsals.convocation.emptySearch.title", {
                    query: query.trim(),
                  })}
                </p>
                <p className="text-ink-2 text-sm">
                  {t("dashboard.rehearsals.convocation.emptySearch.body")}
                </p>
                <Link
                  href={`/${lng}/dashboard/members`}
                  className="text-green mt-1 rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                >
                  {t("dashboard.rehearsals.convocation.emptySearch.action")}
                </Link>
              </div>
            ) : (
              <>
                <PeopleList
                  heading={t("dashboard.rehearsals.convocation.invited")}
                  columnPerson={t("dashboard.rehearsals.panel.columns.person")}
                  count={roster.length}
                  shown={
                    needle === ""
                      ? null
                      : t("dashboard.rehearsals.convocation.shown", {
                          shown: invitedRows.length,
                          total: roster.length,
                        })
                  }
                  entries={invitedRows.map((row) => ({
                    key: `person-${row.personId}`,
                    name: row.name,
                    detail: (
                      <Tag
                        tone={
                          row.response ? RESPONSE_TONE[row.response] : "neutral"
                        }
                      >
                        {t(
                          `dashboard.rehearsals.response.${row.response ?? "UNANSWERED"}`,
                        )}
                      </Tag>
                    ),
                    control: (
                      <Button
                        type="button"
                        variant="danger"
                        aria-pressed={removed.includes(row.personId)}
                        aria-label={t(
                          "dashboard.rehearsals.convocation.removeLabel",
                          { name: row.name },
                        )}
                        className={ROW_CONTROL}
                        onClick={() =>
                          toggle(removed, setRemoved, row.personId)
                        }
                      >
                        <CrossIcon />
                      </Button>
                    ),
                  }))}
                />

                {candidates === null ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1">
                      <h3 className={LABEL_TEXT}>
                        {t("dashboard.rehearsals.convocation.available")}
                      </h3>
                    </div>
                    <p className="py-4 text-center text-ink-2 text-sm">
                      {t("dashboard.rehearsals.convocation.unavailable")}
                    </p>
                  </div>
                ) : (
                  <PeopleList
                    heading={t("dashboard.rehearsals.convocation.available")}
                    columnPerson={t(
                      "dashboard.rehearsals.panel.columns.person",
                    )}
                    count={available.length}
                    shown={
                      needle === ""
                        ? null
                        : t("dashboard.rehearsals.convocation.shown", {
                            shown: availableRows.length,
                            total: available.length,
                          })
                    }
                    entries={availableRows.map((option) => ({
                      key: `candidate-${option.id}`,
                      name: option.label,
                      detail: null,
                      control: (
                        <Button
                          type="button"
                          aria-pressed={added.includes(option.id)}
                          aria-label={t(
                            "dashboard.rehearsals.convocation.addLabel",
                            { name: option.label },
                          )}
                          className={ROW_CONTROL}
                          onClick={() => toggle(added, setAdded, option.id)}
                        >
                          <PlusIcon />
                        </Button>
                      ),
                    }))}
                  />
                )}
              </>
            )}
          </div>

          <form
            action={convocationAction}
            className="flex flex-col gap-3 border-t border-border bg-canvas px-4 py-3 sm:px-5"
          >
            <input type="hidden" name="operation" value="convocation" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={detail.id} />
            {/* Only the delta travels: one field per person, never the whole roster. */}
            {added.map((personId) => (
              <input
                key={`add-${personId}`}
                type="hidden"
                name="addPersonId"
                value={personId}
              />
            ))}
            {removed.map((personId) => (
              <input
                key={`remove-${personId}`}
                type="hidden"
                name="removePersonId"
                value={personId}
              />
            ))}

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-ink-2 text-xs">
                {t("dashboard.rehearsals.convocation.pending")}
              </p>
              <p className="text-ink text-xs font-medium tabular-nums">
                {changed
                  ? pending
                  : t("dashboard.rehearsals.convocation.noChanges")}
              </p>
            </div>

            <ErrorBanner
              message={convocationFailure}
              detail={convocationState.detail}
            />

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => setOpen(null)}>
                {t("dashboard.forms.cancel")}
              </Button>
              <SubmitButton
                label={
                  changed
                    ? t("dashboard.rehearsals.convocation.apply")
                    : t("dashboard.rehearsals.convocation.noChanges")
                }
                pendingLabel={t("dashboard.forms.working")}
                variant="solid"
                disabled={!changed}
              />
            </div>

            <p className="text-ink-2 text-xs">
              {t("dashboard.rehearsals.convocation.note")}
            </p>
          </form>
        </Sheet>
      )}

      {open === "delete" && (
        <ConfirmDialog
          title={t("dashboard.rehearsals.remove.title")}
          description={
            <p className="text-danger text-sm">
              {t("dashboard.rehearsals.remove.warning")}
            </p>
          }
          onCancel={() => setOpen(null)}
        >
          <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-1 rounded-card border border-border bg-canvas px-4 py-3">
              <p className="text-ink text-sm font-semibold">{detail.title}</p>
              <p className="text-ink-2 font-mono text-xs tabular-nums">
                {[when?.date ?? detail.date, when?.time, duration]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {detail.venue && (
                <p className="text-ink-2 text-xs">{detail.venue.name}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusTag
                label={t(`dashboard.rehearsals.state.${detail.state}`)}
                tone={STATE_TONE[detail.state]}
              />
              <Tag tone="warn">
                {t("dashboard.rehearsals.remove.facts", {
                  count: detail.counters.marked,
                  convoked: t("dashboard.rehearsals.panel.convoked", {
                    count: detail.counters.convoked,
                  }),
                })}
              </Tag>
            </div>

            <p className="hidden text-ink-2 text-xs sm:block">
              {t("dashboard.rehearsals.remove.body")}
            </p>
            <p className="text-ink-2 text-xs sm:hidden">
              {t("dashboard.rehearsals.remove.mobileBody", {
                date: when?.date ?? detail.date,
                count: detail.counters.convoked,
              })}
            </p>
          </div>

          <form
            action={deleteAction}
            className="flex flex-col gap-3 border-t border-border bg-canvas px-4 py-3 sm:px-5"
          >
            <input type="hidden" name="operation" value="delete" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={detail.id} />

            <ErrorBanner message={deleteFailure} detail={deleteState.detail} />

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" onClick={() => setOpen(null)}>
                {t("dashboard.forms.cancel")}
              </Button>
              <SubmitButton
                label={t("dashboard.rehearsals.remove.confirm")}
                pendingLabel={t("dashboard.forms.working")}
                variant="danger"
              />
            </div>
          </form>
        </ConfirmDialog>
      )}
    </Card>
  );
}

/**
 * One sheet of the detail: a labelled dialog that takes the focus and gives it back.
 *
 * The focus moves to the surface rather than to the first control, so a screen reader announces the
 * title before anything else, and Escape closes it from wherever the focus is inside.
 */
function Sheet({
  titleId,
  onClose,
  children,
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const restore = useRef<Element | null>(null);

  useEffect(() => {
    restore.current = document.activeElement;
    surface.current?.focus();

    return () => {
      if (restore.current instanceof HTMLElement) restore.current.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-ink/40" aria-hidden="true" />
      <div
        ref={surface}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;

          event.stopPropagation();
          onClose();
        }}
        className="relative flex max-h-full w-full max-w-[520px] flex-col overflow-y-auto rounded-card border border-border bg-surface focus:outline-none"
      >
        {children}
      </div>
    </div>
  );
}

/** One person of a list, as a row below `md` and a real table from `md` up. */
interface PersonEntry {
  key: string;
  name: string;
  /** The second line of the row: the answer of a convoked person, `null` for a candidate. */
  detail: ReactNode;
  control: ReactNode;
}

function PeopleList({
  heading,
  columnPerson,
  count,
  shown,
  entries,
}: {
  heading: string;
  columnPerson: string;
  count: number;
  shown: string | null;
  entries: PersonEntry[];
}) {
  const who = (entry: PersonEntry) => (
    <span className="flex min-w-0 flex-col">
      <b className="text-ink truncate text-sm font-medium">{entry.name}</b>
      {entry.detail}
    </span>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1">
        <h3 className={LABEL_TEXT}>{heading}</h3>
        <b className="text-ink-2 text-xs font-semibold tabular-nums">{count}</b>
      </div>

      {entries.length === 0 ? null : (
        <>
          <ul aria-label={heading} className="flex flex-col md:hidden">
            {entries.map((entry) => (
              <li
                key={entry.key}
                className="flex items-center gap-2 border-b border-border py-2 last:border-b-0"
              >
                {who(entry)}
                {entry.control}
              </li>
            ))}
          </ul>

          <table aria-label={heading} className="hidden w-full md:table">
            <thead>
              <tr>
                <th className={`${TH} px-1`}>{columnPerson}</th>
                <th className={`${TH} px-1 text-right`}>
                  <span className="sr-only">{heading}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.key} className="border-t border-border">
                  <td className="px-1 py-2 align-middle">{who(entry)}</td>
                  <td className="px-1 py-2 text-right align-middle">
                    {entry.control}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {shown !== null && <p className="text-ink-2 text-xs">{shown}</p>}
    </div>
  );
}

/** The ✕ of a remove control; the label comes from the button, never from the glyph. */
function CrossIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** The + of an add control. */
function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** The "2 altas · 1 baja" line: only the parts that moved, so an empty delta prints nothing. */
function deltaText(
  t: (key: string, options?: Record<string, unknown>) => string,
  added: number,
  removed: number,
): string {
  const parts: string[] = [];

  if (added > 0) {
    parts.push(t("dashboard.rehearsals.convocation.added", { count: added }));
  }

  if (removed > 0) {
    parts.push(
      t("dashboard.rehearsals.convocation.removed", { count: removed }),
    );
  }

  return parts.join(" · ");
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

/** The band's wall clock of an instant, split into the two labels the facts print. */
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

/** A row of the table, shared with the table header metric. */
const TH =
  "px-4 py-2.5 text-left text-xs font-normal uppercase tracking-wide text-ink-2 sm:px-5";
