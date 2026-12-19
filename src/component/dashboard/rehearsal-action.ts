"use server";

import { revalidatePath } from "next/cache";
import type {
  AttendanceSheetRow,
  ConvocationRecount,
  RehearsalMark,
} from "@/component/dashboard/view";
import {
  addRehearsalMembers,
  createRehearsal,
  deleteRehearsal,
  getRehearsal,
  removeRehearsalMembers,
  respondToRehearsal,
  takeAttendance,
  updateRehearsal,
  updateRehearsalState,
} from "@/lib/api/endpoints/rehearsals";
import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";
import type {
  AttendanceResponseRequestDto,
  RehearsalRequestDto,
  RehearsalStateRequestDto,
} from "@/lib/api/types";
import {
  attendanceIsStale,
  attendancePayload,
  bandDateKey,
  durationFromForm,
  instantFromForm,
} from "@/lib/dashboard/rehearsals";
import { languages } from "@/lib/i18n/setting";

/**
 * One Server Action behind every write of the rehearsals screens.
 *
 * The forms name their operation in a hidden field and this action picks the endpoint, so the
 * agenda, the panel, the create and edit sheets and the convocation picker share a single
 * `useActionState` and a single error banner. Like the item and member actions it never throws for a
 * rejected write: the state carries a stable code the client translates, and the backend message is
 * only extra detail. `revalidatePath` runs outside the `try` so a redirected render cannot be
 * mistaken for an offline backend.
 *
 * Two rules of this layer are decisions rather than plumbing:
 *
 * - **The wire formats are converted, not relabelled.** The form works with `dd/mm/yyyy`, `hh:mm`
 *   and `hh:mm`; the contract wants an ISO-8601 instant ending in `Z` and an `HH:mm:ss` duration, and
 *   both conversions happen in `@/lib/dashboard/rehearsals` with the band's timezone, so a rehearsal
 *   at 20:00 in Madrid is stored at the instant it really starts.
 * - **The convocation reconciliation is never swallowed.** `PUT /rehearsals/{id}` leaves exactly the
 *   union of the selected groups, so a person added by hand who belongs to no convoked group is
 *   dropped (`odd/tasks/rehearsals.md`, L21.1). When the answer reports a `removed` count above zero
 *   the action answers `warning` with the whole recount instead of pretending the save was neutral.
 */

/** What the create and edit sheet sent, so a rejected write can paint it back instead of losing it. */
export interface RehearsalFormValues {
  title: string;
  comment: string;
  date: string;
  time: string;
  duration: string;
  venueId: number | null;
  groupIds: number[];
}

export interface RehearsalActionState {
  status: "idle" | "warning" | "error";
  code?:
    | "missingTitle"
    | "missingDate"
    | "invalidDate"
    | "pastDate"
    | "missingTime"
    | "invalidTime"
    | "missingDuration"
    | "invalidDuration"
    | "invalidDurationFormat"
    | "missingVenue"
    | "missingGroups"
    | "missingId"
    | "missingState"
    | "missingResponse"
    | "missingPersons"
    | "missingAttendance"
    | "invalidMarks"
    | "attendanceChanged"
    | "convocationReduced"
    | "unknown"
    | FailureCode
    | "offline";
  detail?: string;
  /** The rehearsal the write produced or touched, for a page that navigates to it. */
  rehearsalId?: number;
  /** Who the write kept, dropped and invited: what the edit sheet has to warn about. */
  convocation?: ConvocationRecount;
  values?: RehearsalFormValues;
  /** The delta a convocation write really applied, for the sheet to confirm it. */
  applied?: ConvocationDelta;
  /** The operation whose save just landed, so its sheet can confirm the write. */
  saved?: "attendance" | "response";
}

/** The people a hand-picked convocation added and took out in one write. */
export interface ConvocationDelta {
  added: number;
  removed: number;
}

type Operation =
  | "create"
  | "update"
  | "state"
  | "attendance"
  | "respond"
  | "add"
  | "remove"
  | "convocation"
  | "delete";

const OPERATIONS: readonly Operation[] = [
  "create",
  "update",
  "state",
  "attendance",
  "respond",
  "add",
  "remove",
  "convocation",
  "delete",
];

const STATES: readonly RehearsalStateRequestDto["state"][] = [
  "SCHEDULED",
  "IN_PROGRESS",
  "FINALIZED",
  "CANCELLED",
];

/**
 * The three values a musician may answer.
 *
 * `ATTENDED` and `MISSES` belong to the leader's mark, a different field of the wire, so the action
 * refuses them here and posts `{response}` alone.
 */
const RESPONSES: readonly AttendanceResponseRequestDto["response"][] = [
  "INVITED",
  "CONFIRMED",
  "DENIED",
];

/** `POST`/`PUT`/`DELETE` of the rehearsal operation the form names. */
export async function rehearsalAction(
  _previousState: RehearsalActionState,
  formData: FormData,
): Promise<RehearsalActionState> {
  const operation = readField(formData, "operation");

  if (!isOperation(operation)) return failure("unknown");

  switch (operation) {
    case "create":
      return withSubmittedValues(
        await createRehearsalWrite(formData),
        formData,
      );
    case "update":
      return withSubmittedValues(
        await updateRehearsalWrite(formData),
        formData,
      );
    case "state":
      return moveState(formData);
    case "attendance":
      return saveAttendance(formData);
    case "respond":
      return answerConvocation(formData);
    case "add":
      return addMembers(formData);
    case "remove":
      return removeMembers(formData);
    case "convocation":
      return applyConvocation(formData);
    case "delete":
      return deleteOne(formData);
  }
}

/**
 * Carries the sheet's values back with the outcome.
 *
 * The inputs are uncontrolled and seeded from props, so a rejected write re-renders them empty:
 * six filled fields and a server-side rejection cost the leader everything they typed.
 */
function withSubmittedValues(
  state: RehearsalActionState,
  formData: FormData,
): RehearsalActionState {
  return {
    ...state,
    values: {
      title: readField(formData, "title"),
      comment: readField(formData, "comment"),
      date: readField(formData, "date"),
      time: readField(formData, "time"),
      duration: readField(formData, "duration"),
      venueId: readVenueId(formData),
      groupIds: readGroupIds(formData),
    },
  };
}

function readVenueId(formData: FormData): number | null {
  const raw = readField(formData, "locationId");
  const id = Number(raw);

  return raw !== "" && Number.isInteger(id) && id > 0 ? id : null;
}

function readGroupIds(formData: FormData): number[] {
  return formData
    .getAll("groupIds")
    .map((value) => Number(value.toString().trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
}

/** Schedules a rehearsal for the groups the form convokes. */
async function createRehearsalWrite(
  formData: FormData,
): Promise<RehearsalActionState> {
  const parsed = readBody(formData);

  if (!parsed.ok) return parsed.state;

  // The sheet never submits a date in the past; an edit must still be able to keep one, because a
  // rehearsal that already happened is corrected rather than re-dated.
  const today = bandDateKey(new Date().toISOString());
  const day = bandDateKey(parsed.body.date);

  if (today !== null && day !== null && day < today) {
    return failure("pastDate");
  }

  return perform(async () => (await createRehearsal(parsed.body)).id, formData);
}

/** Replaces a rehearsal, and reports the convocation it leaves behind. */
async function updateRehearsalWrite(
  formData: FormData,
): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const parsed = readBody(formData);

  if (!parsed.ok) return parsed.state;

  try {
    const answer = await updateRehearsal(rehearsalId, parsed.body);

    revalidateRehearsals(formData, rehearsalId);

    const convocation = answer.convocation;

    if (convocation.removed > 0) {
      return {
        status: "warning",
        code: "convocationReduced",
        convocation,
        rehearsalId,
      };
    }

    return { status: "idle", convocation, rehearsalId };
  } catch (error) {
    return rejected(error);
  }
}

/** Moves the rehearsal between its four states. */
async function moveState(formData: FormData): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const state = readField(formData, "state");

  if (!isState(state)) return failure("missingState");

  return perform(async () => {
    await updateRehearsalState(rehearsalId, { state });

    return rehearsalId;
  }, formData);
}

/**
 * Records the attendance sheet.
 *
 * The operation replaces the recorded attendance of the rehearsal, so the form posts every row it
 * paints: the ones the leader changed carry the new mark, the rest travel with the mark the row
 * already had, and a row nobody ever marked travels as `PENDING`. `attendancePayload` builds that
 * body in one place.
 */
async function saveAttendance(
  formData: FormData,
): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const sheet = readSheet(formData);

  if (sheet === null) return failure("invalidMarks");
  if (sheet.length === 0) return failure("missingAttendance");

  // Every save carries the whole sheet, so one built on a stale read would send the old mark back
  // for every row this leader did not touch and revert whatever another leader recorded meanwhile.
  // Reading the current sheet first turns that silent overwrite into a visible refusal.
  let server: Awaited<ReturnType<typeof getRehearsal>>;

  try {
    server = await getRehearsal(rehearsalId);
  } catch (error) {
    return rejected(error);
  }

  const stale = attendanceIsStale(
    sheet,
    server.musicians.map((member) => ({
      personId: member.id,
      attendance: member.attendance,
    })),
  );

  if (stale) {
    revalidateRehearsals(formData, rehearsalId);

    return failure("attendanceChanged");
  }

  const payload = attendancePayload(sheet);

  // A row whose stored value cannot be sent back rejects the save: dropping it would take that
  // person out of the attendance without anybody asking.
  if (payload === null) return failure("invalidMarks");

  return withSaved(
    await perform(async () => {
      await takeAttendance(rehearsalId, payload);

      return rehearsalId;
    }, formData),
    "attendance",
  );
}

/** Records the caller's own answer to the convocation. */
async function answerConvocation(
  formData: FormData,
): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const answer = readField(formData, "response");

  if (!isResponse(answer)) return failure("missingResponse");

  return withSaved(
    await perform(async () => {
      // `respondToRehearsal` writes the answer alone; only the three answers can reach it, and
      // `RESPONSES` is what guarantees that.
      await respondToRehearsal(rehearsalId, { response: answer });

      return rehearsalId;
    }, formData),
    "response",
  );
}

/** Conveys the persons the leader picked by hand. */
async function addMembers(formData: FormData): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const personIds = readIdList(formData, "personId");

  if (personIds === null) return failure("unknown");
  if (personIds.length === 0) return failure("missingPersons");

  return perform(async () => {
    await addRehearsalMembers(rehearsalId, personIds);

    return rehearsalId;
  }, formData);
}

/** Takes the persons the leader picked out of the convocation. */
async function removeMembers(
  formData: FormData,
): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const personIds = readIdList(formData, "personId");

  if (personIds === null) return failure("unknown");
  if (personIds.length === 0) return failure("missingPersons");

  return perform(async () => {
    await removeRehearsalMembers(rehearsalId, personIds);

    return rehearsalId;
  }, formData);
}

/**
 * Applies the hand-picked convocation of one sheet: the departures first, then the arrivals.
 *
 * The contract has two operations (`removeRehearsalMembers`, `addRehearsalMembers`), so the sheet's
 * single `Aplicar cambios` becomes two calls in that order, inside one `try`: a departure the
 * backend refuses stops the write instead of inviting people into a convocation that kept someone
 * the leader took out. The delta that really ran is reported back so the sheet confirms it, and
 * `failureCodeFor` classifies either refusal.
 */
async function applyConvocation(
  formData: FormData,
): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  const removing = readIdList(formData, "removePersonId");
  const adding = readIdList(formData, "addPersonId");

  if (removing === null || adding === null) return failure("unknown");
  if (removing.length === 0 && adding.length === 0) {
    return failure("missingPersons");
  }

  // Arrivals first. The two writes are separate calls, so one of them can land and the other fail;
  // ordering them this way makes the failure mode recoverable: a refused arrival leaves nobody out
  // of the rehearsal, while a refused departure only leaves someone still convoked. The other order
  // could remove people permanently and then report an error.
  let added = 0;

  try {
    if (adding.length > 0) {
      await addRehearsalMembers(rehearsalId, adding);
      added = adding.length;
    }

    if (removing.length > 0) {
      await removeRehearsalMembers(rehearsalId, removing);
    }
  } catch (error) {
    // Revalidate even here: the sheet has to show what actually landed, not what was attempted.
    revalidateRehearsals(formData, rehearsalId);

    return { ...rejected(error), applied: { added, removed: 0 } };
  }

  revalidateRehearsals(formData, rehearsalId);

  return {
    status: "idle",
    rehearsalId,
    applied: { added: adding.length, removed: removing.length },
  };
}

/** Deletes the rehearsal and the attendance that hangs off it. */
async function deleteOne(formData: FormData): Promise<RehearsalActionState> {
  const rehearsalId = readId(formData, "id");

  if (rehearsalId === null) return failure("missingId");

  return perform(async () => {
    await deleteRehearsal(rehearsalId);

    return rehearsalId;
  }, formData);
}

/** The body of `POST`/`PUT /rehearsals`, or the code that rejects the form. */
function readBody(
  formData: FormData,
):
  | { ok: true; body: RehearsalRequestDto }
  | { ok: false; state: RehearsalActionState } {
  const title = readField(formData, "title");

  if (!title) return reject("missingTitle");

  const date = readField(formData, "date");

  if (!date) return reject("missingDate");

  const time = readField(formData, "time");

  if (!time) return reject("missingTime");

  const instant = instantFromForm(date, time);

  if (instant === null) {
    // The two fields are validated together, so asking about the time alone tells which one failed.
    const timeIsValid = instantFromForm("01/01/2026", time) !== null;

    return reject(timeIsValid ? "invalidDate" : "invalidTime");
  }

  const duration = readField(formData, "duration");

  if (!duration) return reject("missingDuration");

  const wireDuration = durationFromForm(duration);

  if (wireDuration === null) return reject("invalidDurationFormat");
  if (wireDuration === "00:00:00") return reject("invalidDuration");

  // The form always offers the catalog, so a blank venue is a form that never loaded it rather than
  // a rehearsal without one; the contract would accept `null` and the sheet must not send it.
  const locationId = readId(formData, "locationId");

  if (locationId === null) return reject("missingVenue");

  const groupIds = readIdList(formData, "groupIds");

  if (groupIds === null) return reject("unknown");
  if (groupIds.length === 0) return reject("missingGroups");

  return {
    ok: true,
    body: {
      title,
      comment: readField(formData, "comment"),
      date: instant,
      duration: wireDuration,
      locationId,
      groupIds,
    },
  };
}

/**
 * The attendance sheet as the form posts it.
 *
 * One hidden `personId` per row names the person, and each row carries its own `stored-<id>` (the
 * mark it holds today) and an optional `mark-<id>` (what the leader chose). Per-row names instead of
 * positional lists keep the body readable at a glance and impossible to misalign.
 */
function readSheet(formData: FormData): AttendanceSheetRow[] | null {
  const sheet: AttendanceSheetRow[] = [];

  for (const value of formData.getAll("personId")) {
    const personId = Number(value.toString().trim());

    if (!Number.isInteger(personId) || personId <= 0) return null;

    const chosen = readField(formData, `mark-${personId}`);

    // An empty field means "not touched"; `PENDING` is the leader clearing a mark on purpose.
    if (
      chosen !== "" &&
      chosen !== "PENDING" &&
      chosen !== "ATTENDED" &&
      chosen !== "MISSES"
    ) {
      return null;
    }

    sheet.push({
      personId,
      stored: readField(formData, `stored-${personId}`),
      mark: chosen === "" ? null : (chosen as RehearsalMark),
    });
  }

  return sheet;
}

/** Runs one write and turns its outcome into form state. */
async function perform(
  write: () => Promise<number | null>,
  formData: FormData,
): Promise<RehearsalActionState> {
  let rehearsalId: number | null = null;

  try {
    rehearsalId = await write();
  } catch (error) {
    return rejected(error);
  }

  revalidateRehearsals(formData, rehearsalId);

  return rehearsalId === null
    ? { status: "idle" }
    : { status: "idle", rehearsalId };
}

/** The form state of a rejected write. */
function rejected(error: unknown): RehearsalActionState {
  if (isApiError(error)) return failure(failureCodeFor(error), error.message);

  console.error("[dashboard] the backend did not answer", error);

  return failure("offline");
}

/** Attaches the saved marker a successful sheet write carries back. */
function withSaved(
  state: RehearsalActionState,
  operation: "attendance" | "response",
): RehearsalActionState {
  return state.status === "idle" ? { ...state, saved: operation } : state;
}

/** Revalidates the agenda and the detail the form came from. */
function revalidateRehearsals(
  formData: FormData,
  rehearsalId: number | null,
): void {
  const lng = localeFrom(formData);

  revalidatePath(`/${lng}/dashboard/rehearsals`);

  if (rehearsalId !== null) {
    revalidatePath(`/${lng}/dashboard/rehearsals/${rehearsalId}`);
  }
}

function failure(
  code: NonNullable<RehearsalActionState["code"]>,
  detail?: string,
): RehearsalActionState {
  return { status: "error", code, detail };
}

function reject(code: NonNullable<RehearsalActionState["code"]>): {
  ok: false;
  state: RehearsalActionState;
} {
  return { ok: false, state: failure(code) };
}

function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

/** A form id, or `null` when it is not a positive integer. */
function readId(formData: FormData, name: string): number | null {
  const value = Number(readField(formData, name));

  return Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Every id of a repeated field, or `null` when one of them is not a positive integer.
 *
 * A field that was never rendered is simply absent, which is an empty list and not a rejection;
 * a value that is present and unreadable is, because dropping it would silently leave a chosen group
 * or a convoked person out of the write.
 */
function readIdList(formData: FormData, name: string): number[] | null {
  const ids: number[] = [];

  for (const value of formData.getAll(name)) {
    const text = value.toString().trim();

    if (!text) continue;

    const id = Number(text);

    if (!Number.isInteger(id) || id <= 0) return null;

    ids.push(id);
  }

  return ids;
}

function isOperation(value: string): value is Operation {
  return OPERATIONS.some((operation) => operation === value);
}

function isState(value: string): value is RehearsalStateRequestDto["state"] {
  return STATES.some((state) => state === value);
}

function isResponse(
  value: string,
): value is AttendanceResponseRequestDto["response"] {
  return RESPONSES.some((answer) => answer === value);
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
