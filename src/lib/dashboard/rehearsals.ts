import type {
  AttendanceSheetRow,
  Option,
  RehearsalAgendaCounters,
  RehearsalAgendaEntry,
  RehearsalAgendaView,
  RehearsalDayCell,
  RehearsalDetailView,
  RehearsalFace,
  RehearsalFormOptions,
  RehearsalMark,
  RehearsalResponse,
  RehearsalRosterCounters,
  RehearsalRosterRow,
  RehearsalState,
  RehearsalVenueView,
  RehearsalViewerSituation,
} from "@/component/dashboard/view";
import {
  type AttendanceMarkRequestDto,
  allGroups,
  authenticatedUser,
  getRehearsal,
  listRehearsalLocations,
  listRehearsalMembers,
  listRehearsals,
  type PersonRehearsalResponseDto,
  type PGpoint,
  type RehearsalLocationResponse,
  type RehearsalMemberRow,
  groups as readGroups,
  type UserProfileResponse,
} from "@/lib/api";
import { BAND_TIME_ZONE } from "@/lib/api/instant";
import { quietRead, RENDER_SAFE, renderRead } from "./reads";

/**
 * The rehearsals screens' reads, and the pure rules that decide what they paint.
 *
 * Five decisions live here rather than in a component:
 *
 * 1. **The four faces of the panel are derived, never chosen.** `rehearsalFace` is the only place
 *    that decides between `preview`, `live`, `after` and `done`, so no screen can offer the leader a
 *    mode switch the contract does not have.
 * 2. **The month is drawn with one read.** A row of `GET /rehearsals` carries `attendanceRecorded`,
 *    `convoked` and `marked`, so the agenda no longer reads the detail of every finalized rehearsal
 *    to tell `after` from `done`: `rehearsalIsOpen` reads that one flag.
 * 3. **The two acts stay apart.** The wire carries the musician's answer (`response`) and the
 *    leader's mark (`attendance`) in their own fields, so `splitAttendance` reads both and
 *    `attendancePayload` writes only the mark.
 * 4. **Who may mark is the backend's rule, encoded once.** `mayMark` is exactly the rule
 *    `takeAttendance` enforces, read off the session's own role and group.
 * 5. **The coordinates are turned once.** The wire point is `{x: longitude, y: latitude}` and
 *    `rehearsalVenue` answers `{latitude, longitude}`, so no screen repeats the swap.
 *
 * `GET /rehearsals` answers **every** rehearsal for an `ADMIN` or a `GROUP_LEADER` and only their
 * own for a `MUSICIAN`, ordered by date; this layer renders exactly that and filters the month grid
 * on this side, so it invents no permission filter. A row whose `response` and `attendance` are
 * `null` is a rehearsal the caller has no person row in — an organizer reading one they were not
 * convoked to — which is not the same as an unanswered one.
 */

/** The band's timezone: every wall clock the screens show and every instant they send. */
export { BAND_TIME_ZONE };

/**
 * The month agenda of the session, or `null` when the backend does not answer.
 *
 * `month` is a `yyyy-mm`; the month of today in the band's timezone is used when the caller omits
 * it. Cells are Monday first and include the leading and trailing days of the neighbouring months,
 * which report `inMonth: false`.
 */
export async function rehearsalAgenda(
  next: string,
  month?: string,
): Promise<RehearsalAgendaView | null> {
  return renderRead(
    async () => {
      const today = bandDateKey(new Date().toISOString());

      if (today === null) throw new Error("The current date is not readable.");

      const shown = isMonthKey(month) ? month : today.slice(0, 7);
      // One read for the whole month: the row itself says whether the attendance was recorded.
      const rows = await listRehearsals(RENDER_SAFE);
      const entries = rows.flatMap((row): DatedEntry[] => {
        const date = bandDateKey(row.date);

        return date === null || !date.startsWith(shown)
          ? []
          : [{ date, entry: rehearsalAgendaEntry(row) }];
      });

      return {
        month: shown,
        today,
        cells: monthCells(shown, today, entries),
        counters: agendaCounters(entries.map(({ entry }) => entry)),
      };
    },
    next,
    "could not load the rehearsals",
  );
}

/** One rehearsal in full, or `null` when the backend does not answer. */
export async function rehearsalDetail(
  id: number,
  next: string,
): Promise<RehearsalDetailView | null> {
  return renderRead(
    async () => {
      const [record, own, profile] = await Promise.all([
        getRehearsal(id, RENDER_SAFE),
        ownRow(id),
        quietRead(() => authenticatedUser(RENDER_SAFE), next),
      ]);
      const roster = record.musicians.map(toRosterRow);
      const state = rehearsalState(record.state);
      const recorded = roster.some((row) => row.mark !== "PENDING");

      return {
        id: record.id,
        title: record.title,
        comment: record.comment,
        date: record.date,
        duration: record.duration,
        state,
        face: rehearsalFace(state, recorded),
        venue: rehearsalVenue(record.location),
        groupIds: record.groupIds,
        roster,
        counters: rosterCounters(roster),
        viewer: viewerSituation(own, profile, record.groupIds),
      };
    },
    next,
    `could not load rehearsal ${id}`,
  );
}

/**
 * The choices a rehearsal form offers: the venue catalog and the groups to convoke.
 *
 * The venue catalog is the rehearsal one (`/rehearsal-locations`), not the item `Location` catalog,
 * and a deactivated venue stays listed and marked: an edit has to be able to keep the venue the
 * rehearsal already points at. `keep` carries that venue when the catalog does not.
 *
 * The groups come from the admin reader first so a deactivated group stays visible, with the public
 * reader as the fallback, the same way the member form offers them.
 */
export async function rehearsalFormOptions(
  next: string,
  keep?: RehearsalVenueView | null,
): Promise<RehearsalFormOptions> {
  const [venueCatalog, groups] = await Promise.all([
    renderRead(
      () => listRehearsalLocations(RENDER_SAFE),
      next,
      "could not read the rehearsal venue catalog",
    ),
    groupOptions(next),
  ]);

  return {
    venues: withKeptVenue(
      (venueCatalog ?? []).map(toVenueOption),
      keep ?? null,
    ),
    groups,
  };
}

/**
 * The persons that are not part of the rehearsal, for the hand-picked convocation.
 *
 * `excluded` inverts `GET /rehearsals/{id}/members` and answers only `{id, name}`, which is exactly
 * what the picker shows.
 */
export async function rehearsalCandidates(
  id: number,
  next: string,
): Promise<Option[] | null> {
  return renderRead(
    async () => {
      const members = await listRehearsalMembers(id, true, RENDER_SAFE);

      return members.map((member) => ({ id: member.id, label: member.name }));
    },
    next,
    `could not read the persons left out of rehearsal ${id}`,
  );
}

/**
 * The face the panel shows for a rehearsal in that state, given whether its attendance was recorded.
 *
 * A rehearsal that is not finished previews, and a cancelled one previews even when it somehow kept
 * marks: the sheet is not where a cancellation is undone.
 */
export function rehearsalFace(
  state: string,
  attendanceRecorded: boolean,
): RehearsalFace {
  if (state === "IN_PROGRESS") return "live";
  if (state === "FINALIZED") return attendanceRecorded ? "done" : "after";

  return "preview";
}

/**
 * True exactly for a finalized rehearsal that nobody recorded.
 *
 * This is the month's "sin cerrar" marker, and it reads the list row's own `attendanceRecorded` so
 * the month needs no detail read. It delegates to `rehearsalFace` so there is one decision, and the
 * marker can never disagree with the sheet it invites you to open.
 */
export function rehearsalIsOpen(
  state: string,
  attendanceRecorded: boolean,
): boolean {
  return rehearsalFace(state, attendanceRecorded) === "after";
}

/** The state a wire string names, or `SCHEDULED` for one the contract does not. */
export function rehearsalState(value: string): RehearsalState {
  switch (value) {
    case "IN_PROGRESS":
    case "FINALIZED":
    case "CANCELLED":
      return value;
    default:
      return "SCHEDULED";
  }
}

/**
 * The two acts of the sheet, read from their own fields.
 *
 * `response` is the musician's answer and `attendance` the leader's mark; a mark never erases the
 * answer. `null` on both is a caller with no person row in that rehearsal, which reads as no answer
 * and no mark rather than as an `INVITED` nobody asked. `PENDING` is "not marked", not a mark.
 */
export function splitAttendance(
  response: string | null | undefined,
  attendance: string | null | undefined,
): {
  response: RehearsalResponse | null;
  mark: RehearsalMark;
} {
  return {
    response: isResponse(response) ? response : null,
    mark: isMark(attendance) ? attendance : "PENDING",
  };
}

/** The three marks `takeAttendance` accepts, and nothing else. `PENDING` is one of them. */
const WIRE_MARKS = ["PENDING", "ATTENDED", "MISSES"] as const;

/** The three answers `respondToRehearsal` accepts, and nothing else. */
const WIRE_RESPONSES = ["INVITED", "CONFIRMED", "DENIED"] as const;

function isMark(value: string | null | undefined): value is RehearsalMark {
  return WIRE_MARKS.some((mark) => mark === value);
}

function isResponse(
  value: string | null | undefined,
): value is RehearsalResponse {
  return WIRE_RESPONSES.some((response) => response === value);
}

/**
 * Whether the session may record the attendance of a rehearsal.
 *
 * This is the rule `takeAttendance` enforces, encoded exactly as the backend states it:
 * `role === "ADMIN" || (role === "GROUP_LEADER" && groupId != null && groupIds.includes(groupId))`.
 * A session that could not be read marks nothing, so the sheet degrades to read-only instead of by
 * being offered a save the backend would reject.
 */
export function mayMark(
  viewer: Pick<UserProfileResponse, "role" | "groupId"> | null,
  groupIds: readonly number[],
): boolean {
  if (viewer === null) return false;
  if (viewer.role === "ADMIN") return true;
  if (viewer.role !== "GROUP_LEADER") return false;

  const groupId = viewer.groupId;

  return typeof groupId === "number" && groupIds.includes(groupId);
}

/**
 * The body of a `takeAttendance` save: the sheet's **whole** list, not a delta.
 *
 * The operation replaces the recorded attendance of the rehearsal, so every convoked person has to
 * travel: the rows the leader changed carry their new mark, the rows they left alone carry the value
 * the row already had, and a row nobody ever marked travels as `PENDING`. A row whose stored value
 * is not one the operation accepts rejects the whole save (`null`) instead of being dropped, because
 * a dropped row would silently take that person out of the attendance.
 *
 * A `PENDING` mark on the row means "unchanged": the sheet only offers vino / no vino.
 */
export function attendancePayload(
  rows: readonly AttendanceSheetRow[],
): AttendanceMarkRequestDto[] | null {
  const payload: AttendanceMarkRequestDto[] = [];

  for (const row of rows) {
    // `null` is "the leader did not touch this row": it travels with what it had. A concrete mark,
    // `PENDING` included, is what the leader chose — and choosing `PENDING` clears the row.
    const value = row.mark === null ? row.stored : row.mark;

    if (!isMark(value)) return null;

    payload.push({ personId: row.personId, attendance: value });
  }

  return payload;
}

/**
 * True when somebody recorded a mark after this sheet was painted.
 *
 * The attendance endpoint replaces the whole sheet, so a save built on a stale read would send the
 * old value back for every row the leader did not touch and revert whatever happened in between.
 *
 * Every row is compared, including the ones the leader is marking: a row the leader changed can be
 * the very row another leader changed meanwhile, and the rest of the sheet travels with the same
 * stale premise.

 */
export function attendanceIsStale(
  rows: readonly AttendanceSheetRow[],
  server: readonly { personId: number; attendance: string }[],
): boolean {
  const current = new Map(
    server.map((mark) => [mark.personId, mark.attendance]),
  );

  return rows.some((row) => {
    const stored = current.get(row.personId);

    return stored !== undefined && stored !== row.stored;
  });
}

/** One day of the band's calendar. */
export interface BandClock {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
}

/** The wall clock of an instant in the band's timezone, or `null` when it is not an instant. */
export function bandClock(instant: string): BandClock | null {
  const millis = Date.parse(instant);

  if (Number.isNaN(millis)) return null;

  const clock = zoneParts(millis);

  if (clock === null) return null;

  return {
    year: clock.year,
    month: clock.month,
    day: clock.day,
    hours: clock.hours,
    minutes: clock.minutes,
  };
}

/** The `yyyy-mm-dd` an instant falls on in the band's timezone, or `null`. */
export function bandDateKey(instant: string): string | null {
  const clock = bandClock(instant);

  return clock === null ? null : dateKey(clock);
}

/**
 * The instant a `yyyy-mm-dd` and a `hh:mm` name in the band's timezone, as ISO-8601 with its `Z`.
 *
 * Both values are what the native `type="date"` and `type="time"` inputs submit. This converts,
 * it does not label local time as UTC: 20:00 in Madrid is `19:00:00Z` in December and `18:00:00Z`
 * in July, so the backend compares the rehearsal against the real schedule. An ambiguous wall clock
 * (the hour the clocks go back) resolves to the first of its two instants; a date or a time that
 * does not exist comes back `null`.
 */
export function instantFromForm(date: string, time: string): string | null {
  const day = parseFormDate(date);
  const clock = parseFormTime(time);

  if (day === null || clock === null) return null;

  const wall = Date.UTC(
    day.year,
    day.month - 1,
    day.day,
    clock.hours,
    clock.minutes,
  );
  const offset = zoneOffset(wall - zoneOffset(wall));

  return isoInstant(wall - offset);
}

/** The `yyyy-mm-dd` and `hh:mm` the native inputs work with for an instant, or `null`. */
export function formFromInstant(
  instant: string,
): { date: string; time: string } | null {
  const clock = bandClock(instant);

  if (clock === null) return null;

  return {
    date: `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`,
    time: `${pad(clock.hours)}:${pad(clock.minutes)}`,
  };
}

/** The `HH:mm:ss` a `hh:mm` duration names, or `null` when it is not a real one. */
export function durationFromForm(value: string): string | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());

  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);

  if (hours > 23 || minutes > 59 || seconds > 59) return null;

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** The `hh:mm` the form works with for an `HH:mm:ss` duration, or `null`. */
export function durationToForm(duration: string): string | null {
  const match = /^(\d{2}):(\d{2}):(\d{2})$/.exec(duration.trim());

  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);

  if (hours > 23 || minutes > 59 || seconds > 59) return null;

  return `${pad(hours)}:${pad(minutes)}`;
}

/**
 * The reads that only carry the day of the month, so the grid and the counters agree on which day a
 * rehearsal belongs to even when it starts after midnight UTC.
 */
interface DatedEntry {
  date: string;
  entry: RehearsalAgendaEntry;
}

/**
 * The cells of a month, Monday first, with the rehearsals of the month attached to their day.
 *
 * Six weeks are not forced: the grid covers the month it shows, so a February that starts on a
 * Monday paints four rows instead of six empty ones.
 */
function monthCells(
  month: string,
  today: string,
  entries: readonly DatedEntry[],
): RehearsalDayCell[] {
  const days = gridDays(month);

  if (days === null) return [];

  const byDate = new Map<string, RehearsalAgendaEntry[]>();

  for (const { date, entry } of entries) {
    const day = byDate.get(date);

    if (day) day.push(entry);
    else byDate.set(date, [entry]);
  }

  return days.map((day) => ({
    date: day.date,
    day: day.day,
    inMonth: day.inMonth,
    today: day.date === today,
    rehearsals: byDate.get(day.date) ?? [],
  }));
}

/** Every day the grid of a month paints, leading and trailing ones included. */
function gridDays(
  month: string,
): { date: string; day: number; inMonth: boolean }[] | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);

  if (!match) return null;

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);

  if (monthNumber < 1 || monthNumber > 12) return null;

  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  // `getUTCDay` counts Sunday as 0; the grid starts on Monday.
  const lead = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cells = Math.ceil((lead + length) / 7) * 7;
  const days: { date: string; day: number; inMonth: boolean }[] = [];

  for (let offset = 0; offset < cells; offset += 1) {
    const date = new Date(Date.UTC(year, monthNumber - 1, 1 - lead + offset));

    days.push({
      date: dateKey({
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
      }),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === monthNumber - 1,
    });
  }

  return days;
}

function agendaCounters(
  entries: readonly RehearsalAgendaEntry[],
): RehearsalAgendaCounters {
  const counters: RehearsalAgendaCounters = {
    total: entries.length,
    scheduled: 0,
    live: 0,
    after: 0,
    done: 0,
    cancelled: 0,
    open: 0,
  };

  for (const entry of entries) {
    switch (entry.state) {
      case "IN_PROGRESS":
        counters.live += 1;
        break;
      case "FINALIZED":
        if (entry.open) counters.after += 1;
        else counters.done += 1;
        break;
      case "CANCELLED":
        counters.cancelled += 1;
        break;
      default:
        counters.scheduled += 1;
    }

    if (entry.open) counters.open += 1;
  }

  return counters;
}

/**
 * One row of the month, as the agenda paints it and as the day cells and counters read it.
 *
 * It holds no roster: the list row already says whether the attendance was recorded, so the month
 * is drawn from one read.
 */
export function rehearsalAgendaEntry(
  row: PersonRehearsalResponseDto,
): RehearsalAgendaEntry {
  const state = rehearsalState(row.state);
  const clock = bandClock(row.date);
  const recorded = row.attendanceRecorded;
  const acts = splitAttendance(row.response, row.attendance);

  return {
    id: row.id,
    title: row.title,
    time: clock === null ? "" : `${pad(clock.hours)}:${pad(clock.minutes)}`,
    state,
    face: rehearsalFace(state, recorded),
    response: acts.response,
    mark: acts.mark,
    open: rehearsalIsOpen(state, recorded),
  };
}

function toRosterRow(member: RehearsalMemberRow): RehearsalRosterRow {
  const { response, mark } = splitAttendance(
    member.response,
    member.attendance,
  );

  return { personId: member.id, name: member.name, response, mark };
}

function rosterCounters(
  roster: readonly RehearsalRosterRow[],
): RehearsalRosterCounters {
  const counters: RehearsalRosterCounters = {
    convoked: roster.length,
    confirmed: 0,
    denied: 0,
    unanswered: 0,
    attended: 0,
    missed: 0,
    marked: 0,
    unmarked: 0,
  };

  for (const row of roster) {
    if (row.response === "CONFIRMED") counters.confirmed += 1;
    else if (row.response === "DENIED") counters.denied += 1;
    else counters.unanswered += 1;

    if (row.mark === "ATTENDED") {
      counters.attended += 1;
      counters.marked += 1;
    } else if (row.mark === "MISSES") {
      counters.missed += 1;
      counters.marked += 1;
    } else {
      counters.unmarked += 1;
    }
  }

  return counters;
}

/**
 * The caller's own row of one rehearsal.
 *
 * `GET /rehearsals` carries the caller's own two acts. Because an `ADMIN` and a `GROUP_LEADER`
 * receive every rehearsal, the row can also exist with both acts `null`, which means the caller has
 * no person row in it: not convoked, and not answered. A read that fails degrades to `null`, which
 * reads the same way rather than blocking the sheet.
 */
async function ownRow(id: number): Promise<PersonRehearsalResponseDto | null> {
  try {
    const rows = await listRehearsals(RENDER_SAFE);

    return rows.find((row) => row.id === id) ?? null;
  } catch (error) {
    console.error(
      `[dashboard] could not read the caller's row of rehearsal ${id}`,
      error,
    );
    return null;
  }
}

function viewerSituation(
  row: PersonRehearsalResponseDto | null,
  profile: Pick<UserProfileResponse, "role" | "groupId"> | null,
  groupIds: readonly number[],
): RehearsalViewerSituation {
  const convoked =
    row !== null && (row.response != null || row.attendance != null);
  const { response, mark } = splitAttendance(row?.response, row?.attendance);

  return {
    convoked,
    response: convoked ? response : null,
    mark: convoked ? mark : null,
    mayMark: mayMark(profile, groupIds),
  };
}

/**
 * The venue of a rehearsal, with its coordinates in the order a maps link takes them.
 *
 * The wire point is `{x, y}` — `x` is the longitude and `y` the latitude — so the swap happens here
 * and nowhere else. A venue with no coordinates is not an error: "no coordinates" is an omitted
 * point or `null`, so it travels as `point: null`.
 */
export function rehearsalVenue(
  location: RehearsalLocationResponse | null | undefined,
): RehearsalVenueView | null {
  if (!location) return null;

  return {
    id: location.id,
    name: location.name,
    point: toPoint(location.point),
  };
}

function toPoint(
  point: PGpoint | null | undefined,
): RehearsalVenueView["point"] {
  if (!point) return null;

  const { x, y } = point;

  return typeof x === "number" && typeof y === "number"
    ? { latitude: y, longitude: x }
    : null;
}

function toVenueOption(location: RehearsalLocationResponse): Option {
  return {
    id: location.id,
    label: location.name,
    inactive: !location.active,
  };
}

/**
 * Adds the venue the rehearsal already points at when the catalog does not list it.
 *
 * Same reason as the item form's kept associations: a select that cannot offer the current venue
 * would replace it with whatever the user then picks.
 */
function withKeptVenue(
  options: Option[],
  kept: RehearsalVenueView | null,
): Option[] {
  if (kept === null) return options;

  const present = options.some((option) => option.id === kept.id);

  return present
    ? options
    : [...options, { id: kept.id, label: kept.name, inactive: true }];
}

/** The groups a rehearsal is convoked from: the admin reader first, the public one as fallback. */
async function groupOptions(next: string): Promise<Option[]> {
  const all = await quietRead(() => allGroups(RENDER_SAFE), next);

  if (all) {
    return all.map((group) => ({
      id: group.id,
      label: group.name,
      inactive: !group.active,
    }));
  }

  const active = await renderRead(
    () => readGroups(RENDER_SAFE),
    next,
    "could not read the groups of the rehearsal form",
  );

  return (active ?? []).map((group) => ({ id: group.id, label: group.name }));
}

/** The wall clock of an instant in the band's timezone, seconds included for the offset. */
interface ZoneParts extends BandClock {
  seconds: number;
}

const BAND_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: BAND_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zoneParts(millis: number): ZoneParts | null {
  const parts = BAND_FORMAT.formatToParts(new Date(millis));
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);

    return part === undefined ? Number.NaN : Number(part.value);
  };
  const clock = {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hours: read("hour"),
    minutes: read("minute"),
    seconds: read("second"),
  };

  const valid = Object.values(clock).every(
    (value) => Number.isInteger(value) && value >= 0,
  );

  return valid ? clock : null;
}

/**
 * How far the band's timezone is from UTC at a given instant, in milliseconds.
 *
 * Read off `Intl` rather than assumed, so the CET/CEST switch is the one the platform knows.
 */
function zoneOffset(millis: number): number {
  const clock = zoneParts(millis);

  if (clock === null) return 0;

  const wall = Date.UTC(
    clock.year,
    clock.month - 1,
    clock.day,
    clock.hours,
    clock.minutes,
    clock.seconds,
  );

  return wall - Math.trunc(millis / 1000) * 1000;
}

function isoInstant(millis: number): string {
  return new Date(millis).toISOString().replace(/\.\d{3}Z$/, "Z");
}

function dateKey(clock: Pick<BandClock, "year" | "month" | "day">): string {
  return `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`;
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

/** A `yyyy-mm-dd` that names a real day, or `null`. */
function parseFormDate(
  text: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  // A day the month does not have rolls over instead of failing, so the round trip is the check.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/** A `hh:mm` that names a real time of day, or `null`. */
function parseFormTime(
  text: string,
): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());

  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) return null;

  return { hours, minutes };
}

/** True when `value` is a `yyyy-mm` the grid can build. */
function isMonthKey(value: string | undefined): value is string {
  return value !== undefined && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}
