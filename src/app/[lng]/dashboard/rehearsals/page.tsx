import RehearsalAgenda from "@/component/dashboard/RehearsalAgenda";
import type {
  RehearsalAgendaView,
  RehearsalDayCell,
} from "@/component/dashboard/view";
import { rehearsalAgenda, rehearsalDetail } from "@/lib/dashboard/rehearsals";

export const dynamic = "force-dynamic";

/** The month the URL may carry. */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * The rehearsals agenda: the month of the URL (or today's), the day it shows and the rehearsal the
 * right-hand panel opens.
 *
 * The screen holds no selection state of its own — the month, the day and the rehearsal all travel
 * in the query string — so this wrapper is the one place that decides what is selected, and every
 * link the agenda paints is a plain destination.
 *
 * Two reads, and the second only when the first found a rehearsal to open: the month is one
 * `GET /rehearsals`, and the sheet needs the detail of that single rehearsal.
 */
export default async function RehearsalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lng } = await params;
  const query = await searchParams;
  const next = `/${lng}/dashboard/rehearsals`;
  const requestedMonth = first(query.month);
  const agenda = await rehearsalAgenda(
    next,
    requestedMonth !== undefined && MONTH.test(requestedMonth)
      ? requestedMonth
      : undefined,
  );
  const selectedDate = pickDate(agenda, first(query.date));
  const selectedId = pickRehearsal(
    agenda?.cells.find((cell) => cell.date === selectedDate),
    first(query.id),
  );
  const detail =
    selectedId === null ? null : await rehearsalDetail(selectedId, next);

  return (
    <RehearsalAgenda
      agenda={agenda}
      detail={detail}
      selectedDate={selectedDate}
      selectedId={selectedId}
    />
  );
}

/**
 * The day the screen shows: the one asked for when the month carries it, then today, then the first
 * day of the month that has a rehearsal.
 *
 * A requested day outside the shown month is ignored rather than honoured, because the grid paints
 * the month: a cell the screen cannot point at would leave the panel talking about a day nobody
 * can see selected.
 */
function pickDate(
  agenda: RehearsalAgendaView | null,
  requested: string | undefined,
): string {
  const cells = agenda?.cells ?? [];
  const asked = cells.find((cell) => cell.date === requested);

  if (asked !== undefined) return asked.date;

  const today = cells.find((cell) => cell.date === agenda?.today);

  if (today !== undefined) return today.date;

  const busy = cells.find((cell) => cell.inMonth && cell.rehearsals.length > 0);

  return (
    busy?.date ??
    cells.find((cell) => cell.inMonth)?.date ??
    cells[0]?.date ??
    ""
  );
}

/** The rehearsal the panel opens: the one asked for when it belongs to the day, else the first. */
function pickRehearsal(
  day: RehearsalDayCell | undefined,
  requested: string | undefined,
): number | null {
  const rows = day?.rehearsals ?? [];
  const asked = rows.find((row) => row.id === Number(requested));

  return asked?.id ?? rows[0]?.id ?? null;
}

/** A query value, which Next hands over as a string or as the list of what was repeated. */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
