"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import { useFormStatus } from "react-dom";
import {
  Button,
  type ButtonVariant,
  SubmitButton,
} from "@/component/ui/button";
import CustomSelect from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { ConfirmDialog } from "@/component/ui/confirm-dialog";
import { ErrorBanner } from "@/component/ui/error-banner";
import {
  DateInput,
  Field,
  TextArea,
  TextInput,
  TimeInput,
} from "@/component/ui/field";
import TagEditor from "@/component/ui/TagEditor";
import { Tag, type TagTone } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import { type RehearsalActionState, rehearsalAction } from "./rehearsal-action";
import {
  optionLabel,
  type RehearsalFormOptions,
  type RehearsalState,
} from "./view";

/** The value of each field, in the shapes the native inputs work with (`yyyy-mm-dd`, `hh:mm`). */
export interface RehearsalFormValues {
  title: string;
  comment: string;
  date: string;
  time: string;
  duration: string;
  venueId: number | null;
  groupIds: number[];
}

/** The rehearsal a form edits. Absent on the create screen. */
export interface RehearsalFormEdit {
  id: number;
  state: RehearsalState;
  /** True when the sheet is `done`: the rehearsal already has recorded attendance. */
  attendanceRecorded: boolean;
  values: RehearsalFormValues;
}

/** State of the form before it was submitted. */
const INITIAL_STATE: RehearsalActionState = { status: "idle" };

/** The empty form of the create screen. */
const EMPTY_VALUES: RehearsalFormValues = {
  title: "",
  comment: "",
  date: "",
  time: "",
  duration: "",
  venueId: null,
  groupIds: [],
};

/**
 * The transition each state allows, and where it lands.
 *
 * `updateRehearsalState` accepts all four states; what is offered here is the lifecycle's own rule:
 * a scheduled rehearsal starts or is cancelled, a live one closes or is cancelled, and a finished or
 * cancelled one is reopened. A finalized rehearsal reopens into `IN_PROGRESS` because that is the
 * state in which its sheet can be marked again; a cancelled one returns to `SCHEDULED`.
 */
const TRANSITIONS: Record<
  RehearsalState,
  {
    target: RehearsalState;
    label: "start" | "close" | "cancel" | "reopen";
    variant: ButtonVariant;
  }[]
> = {
  SCHEDULED: [
    { target: "IN_PROGRESS", label: "start", variant: "solid" },
    { target: "CANCELLED", label: "cancel", variant: "danger" },
  ],
  IN_PROGRESS: [
    { target: "FINALIZED", label: "close", variant: "solid" },
    { target: "CANCELLED", label: "cancel", variant: "danger" },
  ],
  FINALIZED: [{ target: "IN_PROGRESS", label: "reopen", variant: "tint" }],
  CANCELLED: [{ target: "SCHEDULED", label: "reopen", variant: "tint" }],
};

/** The tone each state paints; the label is always spelled out beside it (WCAG 1.4.1). */
const STATE_TONE: Record<RehearsalState, TagTone> = {
  SCHEDULED: "neutral",
  IN_PROGRESS: "ok",
  FINALIZED: "neutral",
  CANCELLED: "danger",
};

/** The field each validation code of the action belongs to. */
type FieldName = "title" | "date" | "time" | "duration" | "venue" | "groups";

const FIELD_OF: Record<string, FieldName> = {
  missingTitle: "title",
  missingDate: "date",
  invalidDate: "date",
  pastDate: "date",
  missingTime: "time",
  invalidTime: "time",
  missingDuration: "duration",
  invalidDuration: "duration",
  invalidDurationFormat: "duration",
  missingVenue: "venue",
  missingGroups: "groups",
};

/** The codes the action answers with copy of its own, under `dashboard.rehearsals.action.*`. */
const ACTION_CODES: readonly string[] = [
  "missingId",
  "missingState",
  "missingResponse",
  "missingPersons",
  "missingAttendance",
  "invalidMarks",
];

/** The link back to the agenda, cancel included. */
const LINK_CLASS =
  "text-green self-start rounded text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green";

/**
 * The create and edit screen of a rehearsal: one form for both modes.
 *
 * Three decisions it holds:
 *
 * 1. **The wire formats never reach the fields.** The page converts the ISO instant and the
 *    `HH:mm:ss` duration into `yyyy-mm-dd`, `hh:mm` and `hh:mm` (`formFromInstant`,
 *    `durationToForm`) and hands them over as `values`; the action converts them back. A client
 *    component cannot import the server reads that own those rules.
 * 2. **The fields are validated in the browser and again by the action.** The action's validation
 *    code names a field, so it paints under that field; every other failure goes to the shared
 *    banner. Nothing is rejected inside this component.
 * 3. **The state block is a second form.** A rehearsal's state is a different write from its
 *    details, and a form cannot nest inside another form.
 */
export default function RehearsalForm({
  options,
  edit = null,
}: {
  options: RehearsalFormOptions;
  edit?: RehearsalFormEdit | null;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const router = useRouter();
  const [state, formAction] = useActionState(rehearsalAction, INITIAL_STATE);
  const [stateMove, moveAction] = useActionState(
    rehearsalAction,
    INITIAL_STATE,
  );
  const [confirmCancel, setConfirmCancel] = useState(false);

  const titleId = useId();
  const commentId = useId();
  const dateId = useId();
  const timeId = useId();
  const durationId = useId();
  const venueId = useId();
  const stateTitleId = useId();

  // A rejected write sends back what was typed: the inputs are uncontrolled and would re-render
  // empty, so the sheet reseeds from the submission before falling back to the record.
  const values = state?.values ?? edit?.values ?? EMPTY_VALUES;
  const agenda = `/${lng}/dashboard/rehearsals`;
  // S8: only active catalog entries, plus the ones the rehearsal already carries (marked inactive).
  // An inactive entry nobody is associated with is never offered, on create or on edit.
  const keptVenueId = edit?.values.venueId ?? null;
  const keptGroupIds = edit?.values.groupIds ?? [];
  const venueOptions = options.venues.filter(
    (venue) => !venue.inactive || venue.id === keptVenueId,
  );
  const groupOptions = options.groups.filter(
    (group) => !group.inactive || keptGroupIds.includes(group.id),
  );
  const code = state.status === "error" ? (state.code ?? "unknown") : null;
  // A code that names a field belongs to that field, and is not repeated in the banner.
  const namedCode = code !== null && FIELD_OF[code] !== undefined ? code : null;

  const fieldError = (field: FieldName): string | undefined =>
    namedCode !== null && FIELD_OF[namedCode] === field
      ? t(`dashboard.rehearsals.form.errors.${namedCode}`)
      : undefined;

  const titleError = fieldError("title");
  const dateError = fieldError("date");
  const timeError = fieldError("time");
  const durationError = fieldError("duration");
  const venueError = fieldError("venue");
  const groupsError = fieldError("groups");

  const banner =
    code !== null && namedCode === null ? failureText(t, code) : null;
  const stateBanner =
    stateMove.status === "error"
      ? failureText(t, stateMove.code ?? "unknown")
      : null;
  // A reduced convocation is a save that happened: the recount is read, and the form stays open
  // until the leader saves again over the convocation it now has.
  const recount =
    state.status === "warning" && state.convocation !== undefined
      ? t("dashboard.rehearsals.warnings.convocationReduced", {
          removed: state.convocation.removed,
          retained: state.convocation.retained,
          invited: state.convocation.invited,
        })
      : null;

  // Both writes end on the sheet: the action revalidates the agenda and the sheet, not this route,
  // so staying here would paint a state the backend already moved.
  const destination =
    state.status === "idle" && state.rehearsalId !== undefined
      ? state.rehearsalId
      : stateMove.status === "idle" && stateMove.rehearsalId !== undefined
        ? stateMove.rehearsalId
        : null;

  useEffect(() => {
    if (destination === null) return;

    // Replace, never push: Back has to leave the submitted form, not return to it.
    router.replace(`${agenda}/${destination}`);
  }, [destination, agenda, router]);

  return (
    <div className="flex w-full max-w-[520px] flex-col gap-6">
      <Link href={agenda} className={LINK_CLASS}>
        ← {t("dashboard.rehearsals.form.back")}
      </Link>

      <h1 className="text-ink text-2xl font-semibold">
        {edit === null
          ? t("dashboard.rehearsals.form.newTitle")
          : t("dashboard.rehearsals.form.editTitle")}
      </h1>

      {edit?.attendanceRecorded && (
        <div className="rounded-card border border-ochre-line bg-ochre/10 px-4 py-3">
          <p className="text-ochre text-sm font-semibold">
            {t("dashboard.rehearsals.form.attendanceTitle")}
          </p>
          <p className="text-ink-2 mt-1 text-xs">
            {t("dashboard.rehearsals.form.attendanceBody")}
          </p>
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <form action={formAction} className="flex flex-col gap-4">
          <input
            type="hidden"
            name="operation"
            value={edit === null ? "create" : "update"}
          />
          <input type="hidden" name="lng" value={lng} />
          {edit !== null && <input type="hidden" name="id" value={edit.id} />}

          <LockedFields>
            <Field
              id={titleId}
              label={t("dashboard.rehearsals.form.title")}
              error={titleError}
            >
              <TextInput
                id={titleId}
                name="title"
                required
                maxLength={120}
                defaultValue={values.title}
                aria-invalid={titleError !== undefined || undefined}
                aria-describedby={titleError ? `${titleId}-error` : undefined}
              />
            </Field>

            <Field
              id={commentId}
              label={t("dashboard.rehearsals.form.comment")}
            >
              <TextArea
                id={commentId}
                name="comment"
                maxLength={400}
                defaultValue={values.comment}
              />
            </Field>

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                id={dateId}
                label={t("dashboard.rehearsals.form.date")}
                error={dateError}
              >
                <DateInput
                  id={dateId}
                  name="date"
                  required
                  defaultValue={values.date}
                  aria-invalid={dateError !== undefined || undefined}
                  aria-describedby={dateError ? `${dateId}-error` : undefined}
                />
              </Field>

              <Field
                id={timeId}
                label={t("dashboard.rehearsals.form.time")}
                error={timeError}
              >
                <TimeInput
                  id={timeId}
                  name="time"
                  required
                  defaultValue={values.time}
                  aria-invalid={timeError !== undefined || undefined}
                  aria-describedby={timeError ? `${timeId}-error` : undefined}
                />
              </Field>
            </div>

            <Field
              id={durationId}
              label={t("dashboard.rehearsals.form.duration")}
              hint={t("dashboard.rehearsals.form.durationHint")}
              error={durationError}
            >
              <TimeInput
                id={durationId}
                name="duration"
                required
                defaultValue={values.duration}
                className="max-w-40"
                aria-invalid={durationError !== undefined || undefined}
                aria-describedby={
                  durationError ? `${durationId}-error` : `${durationId}-hint`
                }
              />
            </Field>

            <Field
              id={venueId}
              label={t("dashboard.rehearsals.form.venue")}
              hint={t("dashboard.rehearsals.form.venueHint")}
              error={venueError}
            >
              <CustomSelect
                id={venueId}
                name="locationId"
                label={t("dashboard.rehearsals.form.venue")}
                placeholder={t("dashboard.rehearsals.form.venuePlaceholder")}
                noOptionsLabel={t("dashboard.rehearsals.form.venueNoOptions")}
                required
                requiredMessage={t(
                  "dashboard.rehearsals.form.errors.missingVenue",
                )}
                defaultValue={
                  values.venueId === null ? "" : String(values.venueId)
                }
                options={venueOptions.map((venue) => ({
                  value: String(venue.id),
                  label: optionLabel(venue, t("dashboard.forms.inactive")),
                }))}
              />
            </Field>

            <div className="flex flex-col gap-1">
              <TagEditor
                name="groupIds"
                label={t("dashboard.rehearsals.form.groups")}
                addLabel={t("dashboard.rehearsals.form.groupsPlaceholder")}
                removeLabel={(name) =>
                  t("dashboard.rehearsals.form.groupRemove", { name })
                }
                emptyCatalogLabel={t("dashboard.rehearsals.form.groupsEmpty")}
                options={groupOptions.map((group) => ({
                  id: group.id,
                  name: optionLabel(group, t("dashboard.forms.inactive")),
                }))}
                defaultSelected={values.groupIds}
              />

              {groupsError !== undefined && (
                <p role="alert" className="text-danger text-xs">
                  {groupsError}
                </p>
              )}

              <p className="text-ink-2 text-xs">
                {t("dashboard.rehearsals.form.groupsHint")}
              </p>

              {edit !== null && (
                <p className="text-ochre text-xs">
                  {t("dashboard.rehearsals.form.convocationRule")}
                </p>
              )}
            </div>
          </LockedFields>

          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <ErrorBanner message={banner} detail={state.detail} />

            {recount !== null && (
              <output className="block rounded-card border border-ochre-line bg-ochre/10 px-3 py-2 text-xs text-ochre">
                {recount}
              </output>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton
                label={
                  edit === null
                    ? t("dashboard.rehearsals.form.submit")
                    : t("dashboard.rehearsals.form.save")
                }
                pendingLabel={t("dashboard.rehearsals.form.creating")}
                variant="solid"
                className="w-full sm:w-auto"
              />
              <Link href={agenda} className={LINK_CLASS}>
                {t("dashboard.rehearsals.form.cancel")}
              </Link>
            </div>
          </div>
        </form>
      </Card>

      {edit !== null && (
        <Card
          as="section"
          aria-labelledby={stateTitleId}
          className="flex flex-col gap-4 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={stateTitleId} className="text-ink text-base font-medium">
              {t("dashboard.rehearsals.form.state.title")}
            </h2>
            <Tag tone={STATE_TONE[edit.state]}>
              {t(`dashboard.rehearsals.state.${edit.state}`)}
            </Tag>
          </div>

          <p className="text-ink-2 text-xs">
            {t("dashboard.rehearsals.form.state.scheduledFor", {
              date: formDateLabel(values.date, lng),
              time: values.time,
            })}
          </p>

          <form action={moveAction} className="flex flex-col gap-3">
            <input type="hidden" name="operation" value="state" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={edit.id} />

            <ErrorBanner message={stateBanner} detail={stateMove.detail} />

            <Transitions
              state={edit.state}
              onCancelRequest={() => setConfirmCancel(true)}
            />
          </form>
        </Card>
      )}

      {edit !== null && confirmCancel && (
        <ConfirmDialog
          title={t("dashboard.rehearsals.form.state.cancelConfirm.title")}
          description={
            <p className="text-ink-2 text-sm">
              {t("dashboard.rehearsals.form.state.cancelConfirm.body")}
            </p>
          }
          onCancel={() => setConfirmCancel(false)}
        >
          <form
            action={(formData) => {
              setConfirmCancel(false);
              moveAction(formData);
            }}
            className="flex flex-col gap-3 px-4 py-4 sm:px-5"
          >
            <input type="hidden" name="operation" value="state" />
            <input type="hidden" name="lng" value={lng} />
            <input type="hidden" name="id" value={edit.id} />
            <input type="hidden" name="state" value="CANCELLED" />

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" onClick={() => setConfirmCancel(false)}>
                {t("dashboard.forms.cancel")}
              </Button>
              <SubmitButton
                label={t(
                  "dashboard.rehearsals.form.state.cancelConfirm.confirm",
                )}
                pendingLabel={t("dashboard.forms.working")}
                variant="danger"
              />
            </div>
          </form>
        </ConfirmDialog>
      )}
    </div>
  );
}

/**
 * Everything the form holds, locked while its action is in flight.
 *
 * A `fieldset[disabled]` disables every control it contains without any of them having to know, and
 * the attribute is only ever set from `useFormStatus`, which has to be read from inside the form.
 */
function LockedFields({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();

  return (
    <fieldset
      disabled={pending}
      className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
    >
      {children}
    </fieldset>
  );
}

/** The buttons a rehearsal in that state may move to. */
function Transitions({
  state,
  onCancelRequest,
}: {
  state: RehearsalState;
  onCancelRequest: () => void;
}) {
  const { t } = useT("app");
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {TRANSITIONS[state].map((transition) => {
        const destructive = transition.target === "CANCELLED";

        return destructive ? (
          <Button
            key={transition.target}
            type="button"
            variant={transition.variant}
            disabled={pending}
            onClick={onCancelRequest}
          >
            {t(`dashboard.rehearsals.form.state.${transition.label}`)}
          </Button>
        ) : (
          <Button
            key={transition.target}
            type="submit"
            name="state"
            value={transition.target}
            variant={transition.variant}
            disabled={pending}
          >
            {t(`dashboard.rehearsals.form.state.${transition.label}`)}
          </Button>
        );
      })}
    </div>
  );
}

/** The copy of a failure: the action's own code first, then the shared ones. */
function failureText(t: (key: string) => string, code: string): string {
  if (ACTION_CODES.some((known) => known === code)) {
    return t(`dashboard.rehearsals.action.${code}`);
  }

  switch (code) {
    case "backend":
    case "offline":
    case "forbidden":
    case "invalid":
    case "notFound":
      return t(`dashboard.forms.errors.${code}`);
    default:
      return t("dashboard.forms.errors.unknown");
  }
}

/**
 * The `yyyy-mm-dd` of the native date input as the copy reads it (`14/03/2026`), in the band's own
 * day: the value is a plain calendar day, so no timezone may shift it.
 */
function formDateLabel(date: string, lng: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return date;

  const at = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );

  return new Intl.DateTimeFormat(lng, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(at);
}
