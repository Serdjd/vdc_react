"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import CustomSelect, { type SelectOption } from "@/component/ui/CustomSelect";
import { Card } from "@/component/ui/card";
import { StatusTag, Tag, type TagTone } from "@/component/ui/tag";
import { useT } from "@/lib/i18n/useT";
import RehearsalSheet from "./RehearsalSheet";
import type {
  RehearsalAgendaEntry,
  RehearsalAgendaView,
  RehearsalDayCell,
  RehearsalDetailView,
  RehearsalMark,
  RehearsalResponse,
  RehearsalState,
} from "./view";

/** The week the grid and the phone strip start on. */
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/** The tone each answer paints; the label always travels with it (WCAG 1.4.1). */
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

/**
 * The three link shapes this screen needs, mirroring `src/component/ui/button.tsx`.
 *
 * Navigation is a link, not a button: the month, the day and the selected rehearsal all live in the
 * URL, so every one of them stays a real destination — middle-clickable, shareable and reachable
 * with the keyboard.
 */
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green";
const SOLID_LINK = `inline-flex min-h-11 items-center justify-center rounded-field bg-green px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-green/90 ${FOCUS}`;
const TINT_LINK = `inline-flex min-h-11 items-center justify-center rounded-field bg-green/10 px-3 py-2 text-sm font-medium text-green transition-colors hover:bg-green/20 ${FOCUS}`;
const ARROW_LINK = `inline-flex size-9 items-center justify-center rounded-field border border-border-strong bg-surface text-ink-2 transition-colors hover:bg-green-soft hover:text-green ${FOCUS}`;

/** The shared shape of a row that reads one rehearsal out: time, title, then its tags. */
const ROW = `flex flex-col gap-2 rounded-field border bg-surface px-3 py-2.5 transition-colors hover:bg-green-soft ${FOCUS}`;

const TH =
  "border-b border-border bg-canvas py-1.5 text-center text-[11px] font-normal uppercase tracking-wide text-ink-2";

const TD = "h-[86px] border-b border-r border-border p-1.5 align-top";

/**
 * The agenda of the band's rehearsals: the month on the left and, from `md` up, the attendance
 * sheet of the selected rehearsal in the right-hand panel.
 *
 * Every choice this screen offers is a destination, never client state: the month, the day and the
 * rehearsal all live in the query string the page reads (`?month=`, `?date=`, `?id=`), so a
 * re-render of the server component is what changes the screen and no local state can fight it.
 *
 * Two decisions of its own:
 *
 * 1. **The month is a real table.** Monday first, one cell per day, a chip per rehearsal and the
 *    ochre «sin cerrar» mark on the ones the backend reports as finished and unrecorded — all of it
 *    read off the view model, so the marker can never disagree with the sheet it invites you to
 *    open.
 * 2. **The day list is painted twice.** Below `md` it is the screen and each row opens the
 *    rehearsal's own page; from `md` up the same rows select inside the right-hand panel and the
 *    sheet renders underneath. A link's destination cannot follow a breakpoint, so each variant is
 *    its own list — the same way the sheet paints rows below `md` and a table from `md` up.
 */
export default function RehearsalAgenda({
  agenda,
  detail,
  selectedDate,
  selectedId,
}: {
  agenda: RehearsalAgendaView | null;
  detail: RehearsalDetailView | null;
  /** `yyyy-mm-dd` of the day the panel shows, always one of the agenda's cells. */
  selectedDate: string;
  selectedId: number | null;
}) {
  const { t } = useT("app");
  const params = useParams<{ lng?: string }>();
  const lng = params?.lng ?? "es";
  const router = useRouter();
  const base = `/${lng}/dashboard/rehearsals`;
  const monthName = agenda === null ? null : monthLabel(agenda.month, lng);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-ink text-2xl font-semibold">
            {t("dashboard.rehearsals.title")}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {t("dashboard.rehearsals.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {agenda !== null && monthName !== null && (
            <>
              <Link
                href={`${base}?month=${shiftMonth(agenda.month, -1)}`}
                aria-label={t("dashboard.rehearsals.month.previous")}
                className={ARROW_LINK}
              >
                <span aria-hidden="true">‹</span>
              </Link>
              <p className="min-w-28 text-center text-xs uppercase tracking-wide text-ink-2">
                {monthName}
              </p>
              <Link
                href={`${base}?month=${shiftMonth(agenda.month, 1)}`}
                aria-label={t("dashboard.rehearsals.month.next")}
                className={ARROW_LINK}
              >
                <span aria-hidden="true">›</span>
              </Link>
              <Link href={`${base}?date=${agenda.today}`} className={TINT_LINK}>
                {t("dashboard.rehearsals.month.today")}
              </Link>
              {/* A jump is a destination too: the pickers navigate, they never hold state. */}
              <CustomSelect
                className="w-36"
                label={t("dashboard.rehearsals.month.picker.month")}
                value={agenda.month.slice(5, 7)}
                options={monthOptions(lng)}
                onChange={(value) =>
                  router.push(
                    `${base}?month=${agenda.month.slice(0, 4)}-${value}`,
                  )
                }
              />
              <CustomSelect
                className="w-28"
                label={t("dashboard.rehearsals.month.picker.year")}
                value={agenda.month.slice(0, 4)}
                options={yearOptions(Number(agenda.month.slice(0, 4)))}
                onChange={(value) =>
                  router.push(
                    `${base}?month=${value}-${agenda.month.slice(5, 7)}`,
                  )
                }
              />
            </>
          )}
          <Link href={`${base}/new`} className={`${SOLID_LINK} sm:ml-2`}>
            {t("dashboard.rehearsals.create")}
          </Link>
        </div>
      </div>

      {agenda === null || monthName === null ? (
        <Card as="section" className="px-5 py-10 text-center">
          <p className="text-sm text-ink">
            {t("dashboard.rehearsals.unavailable")}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-5 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] xl:items-start">
          <div className="flex flex-col gap-4">
            <WeekStrip
              cells={weekOf(agenda.cells, selectedDate)}
              selectedDate={selectedDate}
              base={base}
              monthName={monthName}
            />
            <Card as="section" className="hidden overflow-hidden md:block">
              <p className="border-b border-border px-3.5 py-3 text-xs uppercase tracking-wide text-ink-2">
                {t("dashboard.rehearsals.month.summary", {
                  month: monthName,
                  count: agenda.counters.total,
                })}
              </p>
              <table
                className="w-full table-fixed border-collapse"
                aria-label={t("dashboard.rehearsals.month.label", {
                  month: monthName,
                })}
              >
                <thead>
                  <tr>
                    {WEEKDAYS.map((weekday) => (
                      <th key={weekday} scope="col" className={TH}>
                        {t(`dashboard.rehearsals.month.weekdays.${weekday}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weeks(agenda.cells).map((week) => (
                    <tr key={week[0].date}>
                      {week.map((cell) => (
                        <MonthCell
                          key={cell.date}
                          cell={cell}
                          base={base}
                          selectedDate={selectedDate}
                          selectedId={selectedId}
                        />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            {/* A month without a single rehearsal says so once, under the grid it empties. */}
            {agenda.counters.total === 0 && (
              <Card as="section" className="border-dashed">
                <MonthEmpty monthName={monthName} createHref={`${base}/new`} />
              </Card>
            )}
          </div>

          {agenda.counters.total > 0 && (
            <div className="flex flex-col gap-4">
              <DayPanel
                day={agenda.cells.find((cell) => cell.date === selectedDate)}
                selectedDate={selectedDate}
                selectedId={selectedId}
                detail={detail}
                base={base}
                lng={lng}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** The phone's week: the seven days that carry the selected one. */
function WeekStrip({
  cells,
  selectedDate,
  base,
  monthName,
}: {
  cells: RehearsalDayCell[];
  selectedDate: string;
  base: string;
  monthName: string;
}) {
  const { t } = useT("app");
  const label =
    cells.length === 0
      ? monthName
      : t("dashboard.rehearsals.month.weekLabel", {
          from: cells[0].day,
          to: cells[cells.length - 1].day,
        });

  return (
    <nav
      aria-label={t("dashboard.rehearsals.month.label", { month: monthName })}
      className="md:hidden"
    >
      <ul aria-label={label} className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, index) => {
          const selected = cell.date === selectedDate;

          return (
            <li key={cell.date}>
              <Link
                href={`${base}?date=${cell.date}`}
                aria-current={selected ? "date" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-field border py-1.5 ${FOCUS} ${
                  selected
                    ? "border-green bg-green text-white"
                    : "border-border-strong bg-surface text-ink"
                }`}
              >
                <span
                  className={`text-[10px] uppercase tracking-wide ${selected ? "text-white" : "text-ink-2"}`}
                >
                  {t(`dashboard.rehearsals.month.weekdays.${WEEKDAYS[index]}`)}
                </span>
                <span className="font-mono text-sm tabular-nums">
                  {cell.day}
                </span>
                {/* Which days carry a rehearsal, without spending the phone's width on titles. */}
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${
                    cell.rehearsals.length > 0
                      ? selected
                        ? "bg-white"
                        : "bg-green"
                      : "bg-transparent"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** One day of the month grid. */
function MonthCell({
  cell,
  base,
  selectedDate,
  selectedId,
}: {
  cell: RehearsalDayCell;
  base: string;
  selectedDate: string;
  selectedId: number | null;
}) {
  const { t } = useT("app");
  const selected = cell.inMonth && cell.date === selectedDate;

  return (
    <td
      className={`${TD} ${cell.inMonth ? "" : "bg-canvas"} ${
        selected ? "bg-green-soft" : ""
      } ${cell.today ? "ring-2 ring-inset ring-green" : ""}`}
    >
      <div className="flex items-baseline justify-between gap-1">
        {cell.inMonth ? (
          <Link
            href={`${base}?date=${cell.date}`}
            aria-current={selected ? "date" : undefined}
            className={`rounded px-0.5 font-mono text-[11px] tabular-nums ${FOCUS} ${
              cell.today ? "font-bold text-green" : "text-ink-2"
            }`}
          >
            {cell.day}
          </Link>
        ) : (
          <span className="px-0.5 font-mono text-[11px] tabular-nums text-ink-2/60">
            {cell.day}
          </span>
        )}
        {cell.today && (
          <span className="text-[9px] font-bold uppercase tracking-wide text-green">
            {t("dashboard.rehearsals.month.today")}
          </span>
        )}
      </div>

      <ul className="mt-1 flex flex-col gap-0.5">
        {cell.rehearsals.map((rehearsal) => (
          <li key={rehearsal.id}>
            <Link
              href={`${base}?date=${cell.date}&id=${rehearsal.id}`}
              aria-current={rehearsal.id === selectedId ? "true" : undefined}
              aria-label={`${rehearsal.time} ${rehearsal.title}${
                rehearsal.open
                  ? ` ${t("dashboard.rehearsals.month.openMark")}`
                  : ""
              }`}
              title={rehearsal.title}
              className={chipClass(rehearsal)}
            >
              <span className="flex items-baseline justify-between gap-1">
                <span className="font-mono tabular-nums">{rehearsal.time}</span>
                {rehearsal.open && (
                  <span
                    role="img"
                    className="text-ochre"
                    aria-label={t("dashboard.rehearsals.month.openMark")}
                  >
                    ●
                  </span>
                )}
              </span>
              <span className="block truncate font-medium">
                {rehearsal.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </td>
  );
}

/** The day's rehearsals as the right-hand panel reads them, and the sheet underneath. */
function DayPanel({
  day,
  selectedDate,
  selectedId,
  detail,
  base,
  lng,
}: {
  day: RehearsalDayCell | undefined;
  selectedDate: string;
  selectedId: number | null;
  detail: RehearsalDetailView | null;
  base: string;
  lng: string;
}) {
  const { t } = useT("app");
  const heading = longDate(selectedDate, lng);
  const rows = day?.rehearsals ?? [];

  if (rows.length === 0) {
    return (
      <Card as="section" className="border-dashed">
        <div className="flex flex-col items-start gap-2.5 p-5">
          <h2 className="text-base font-medium text-ink">
            {t("dashboard.rehearsals.empty.dayTitle", { date: heading })}
          </h2>
          <p className="text-sm text-ink-2">
            {t("dashboard.rehearsals.empty.dayBody")}
          </p>
          <Link href={`${base}/new`} className={TINT_LINK}>
            {t("dashboard.rehearsals.empty.dayAction", {
              date: shortDate(selectedDate, lng),
            })}
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <>
      {/* Below md the day list is the screen: each row is the way into the rehearsal's page. */}
      <Card as="section" className="md:hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-base font-medium text-ink">{heading}</h2>
        </div>
        <ul className="flex flex-col gap-2 p-3">
          {rows.map((rehearsal) => (
            <li key={rehearsal.id}>
              <Link
                href={`${base}/${rehearsal.id}`}
                className={`${ROW} ${rowBorder(rehearsal, selectedId)}`}
              >
                <RowText rehearsal={rehearsal} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {/* From md up the same rows select inside the panel, and the sheet renders below them. */}
      <Card as="section" className="hidden md:block">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-base font-medium text-ink">{heading}</h2>
        </div>
        <ul className="flex flex-col gap-2 p-3">
          {rows.map((rehearsal) => (
            <li key={rehearsal.id}>
              <Link
                href={`${base}?date=${selectedDate}&id=${rehearsal.id}`}
                aria-current={rehearsal.id === selectedId ? "true" : undefined}
                className={`${ROW} ${rowBorder(rehearsal, selectedId)}`}
              >
                <RowText rehearsal={rehearsal} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {/* From md up the same rows select inside the panel, and the sheet follows: stacked under
          the day list until xl, beside the month from xl. */}
      <div className="hidden md:block">
        <RehearsalSheet detail={detail} headingLevel="h2" />
      </div>
    </>
  );
}

/** One rehearsal read out as a row: its time and title, then the state and the viewer's own acts. */
function RowText({ rehearsal }: { rehearsal: RehearsalAgendaEntry }) {
  const { t } = useT("app");

  return (
    <>
      <span className="flex items-baseline gap-2">
        <span className="font-mono text-xs tabular-nums text-ink-2">
          {rehearsal.time}
        </span>{" "}
        <span className="text-sm font-medium text-ink">{rehearsal.title}</span>
      </span>{" "}
      <span className="flex flex-wrap items-center gap-1.5">
        <StatusTag
          label={t(`dashboard.rehearsals.state.${rehearsal.state}`)}
          tone={STATE_TONE[rehearsal.state]}
        />
        {rehearsal.response !== null && (
          <>
            {" "}
            <Tag tone={RESPONSE_TONE[rehearsal.response]}>
              {t(`dashboard.rehearsals.response.${rehearsal.response}`)}
            </Tag>
          </>
        )}
        {rehearsal.mark !== "PENDING" && (
          <>
            {" "}
            <Tag tone={MARK_TONE[rehearsal.mark]}>
              {t(`dashboard.rehearsals.attendance.${rehearsal.mark}`)}
            </Tag>
          </>
        )}
      </span>
    </>
  );
}

/** The month with no rehearsals at all: the figure is zero and the way out is one action. */
function MonthEmpty({
  monthName,
  createHref,
}: {
  monthName: string;
  createHref: string;
}) {
  const { t } = useT("app");

  return (
    <div className="flex flex-col items-start gap-2.5 p-5">
      <h2 className="text-base font-medium text-ink">
        {t("dashboard.rehearsals.empty.monthTitle", { month: monthName })}
      </h2>
      <p className="text-sm text-ink-2">
        {t("dashboard.rehearsals.empty.monthBody")}
      </p>
      <Link href={createHref} className={SOLID_LINK}>
        {t("dashboard.rehearsals.empty.monthAction")}
      </Link>
    </div>
  );
}

/** The border of a row: the selected rehearsal of the panel is drawn as chosen. */
function rowBorder(
  rehearsal: RehearsalAgendaEntry,
  selectedId: number | null,
): string {
  return rehearsal.id === selectedId
    ? "border-green"
    : "border-border hover:border-border-strong";
}

/** One chip of the month grid, tinted by the state the contract reports. */
function chipClass(rehearsal: RehearsalAgendaEntry): string {
  const base = `block rounded-sm border px-1.5 py-0.5 text-[11px] leading-tight ${FOCUS}`;

  if (rehearsal.state === "CANCELLED") {
    return `${base} border-danger/35 bg-danger/10 text-danger line-through`;
  }

  if (rehearsal.state === "IN_PROGRESS") {
    return `${base} border-green/45 bg-green-soft font-semibold text-green`;
  }

  return `${base} border-border-strong bg-surface ${
    rehearsal.face === "done" ? "text-ink-2" : "text-ink"
  }`;
}

/** The month's cells grouped into the weeks the grid paints. */
function weeks(cells: readonly RehearsalDayCell[]): RehearsalDayCell[][] {
  const rows: RehearsalDayCell[][] = [];

  for (let start = 0; start < cells.length; start += 7) {
    rows.push(cells.slice(start, start + 7));
  }

  return rows;
}

/** The seven cells that carry `date`, or the first week when it is not on the grid. */
function weekOf(
  cells: readonly RehearsalDayCell[],
  date: string,
): RehearsalDayCell[] {
  const index = cells.findIndex((cell) => cell.date === date);

  if (index < 0) return cells.slice(0, 7);

  const start = Math.floor(index / 7) * 7;

  return cells.slice(start, start + 7);
}

/** The month the agenda shows, as the header and the grid read it out. */
function monthLabel(month: string, lng: string): string {
  const date = monthStart(month);

  return date === null
    ? month
    : new Intl.DateTimeFormat(lng, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
}

/** The day, spelled out: "9 de marzo" in Spanish, "March 9" in English. */
function longDate(date: string, lng: string): string {
  const at = atUtcNoon(date);

  return at === null
    ? date
    : new Intl.DateTimeFormat(lng, {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(at);
}

/** The day, written as short as the copy needs it: "09/03". */
function shortDate(date: string, lng: string): string {
  const at = atUtcNoon(date);

  return at === null
    ? date
    : new Intl.DateTimeFormat(lng, {
        day: "2-digit",
        month: "2-digit",
        timeZone: "UTC",
      }).format(at);
}

/** The first day of a `yyyy-mm`, or `null` when it is not one. */
function monthStart(month: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);

  if (!match) return null;

  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
}

/** A `yyyy-mm-dd` at noon UTC, so no timezone can move it off its own day. */
function atUtcNoon(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return null;

  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );
}

/** The month `delta` months away from a `yyyy-mm`, as the navigation links name it. */
function shiftMonth(month: string, delta: number): string {
  const start = monthStart(month);

  if (start === null) return month;

  const shifted = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + delta, 1),
  );

  return `${shifted.getUTCFullYear()}-${(shifted.getUTCMonth() + 1)
    .toString()
    .padStart(2, "0")}`;
}

/** The twelve months the jump picker offers, named in the user's language. */
function monthOptions(lng: string): SelectOption[] {
  return Array.from({ length: 12 }, (_, index) => ({
    value: pad2(index + 1),
    label: new Intl.DateTimeFormat(lng, {
      month: "long",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2000, index, 1))),
  }));
}

/** The years the jump picker offers: the shown one and two either side of it. */
function yearOptions(year: number): SelectOption[] {
  return Array.from({ length: 5 }, (_, index) => {
    const value = String(year - 2 + index);

    return { value, label: value };
  });
}

function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}
