import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import RehearsalAgenda from "./RehearsalAgenda";
import Sidebar from "./Sidebar";
import type {
  RehearsalAgendaEntry,
  RehearsalAgendaView,
  RehearsalDayCell,
  RehearsalDetailView,
} from "./view";

/** The path the sidebar test renders; the agenda only reads the locale off `useParams`. */
const nav = vi.hoisted(() => ({ pathname: "/es/dashboard/rehearsals" }));

/** The router a month or year jump navigates with. */
const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("./rehearsal-action", () => ({
  rehearsalAction: vi.fn(async () => ({ status: "idle" })),
}));

/** The day the screen opens on: the one the artboard paints as today. */
const TODAY = "2026-03-14";

/** The selected day of the main fixture, which carries the two finalized rehearsals. */
const SELECTED = "2026-03-09";

/**
 * One rehearsal as a day of the grid reads it.
 *
 * The defaults describe a rehearsal nobody has answered nor marked, so each test states only the
 * signal it is about.
 */
function entry(
  overrides: Partial<RehearsalAgendaEntry> & { id: number; title: string },
): RehearsalAgendaEntry {
  return {
    time: "19:30",
    state: "SCHEDULED",
    face: "preview",
    response: null,
    mark: "PENDING",
    open: false,
    ...overrides,
  };
}

/** Finalized, nobody recorded it: the month's «sin cerrar» marker belongs on this one. */
const OPEN = entry({
  id: 70,
  title: "Ensayo de percusión",
  time: "18:00",
  state: "FINALIZED",
  face: "after",
  response: "CONFIRMED",
  open: true,
});

/** Finalized and recorded: the answer and the mark travel together on the day list. */
const DONE = entry({
  id: 74,
  title: "Montaje de escenario",
  time: "11:00",
  state: "FINALIZED",
  face: "done",
  response: "CONFIRMED",
  mark: "ATTENDED",
});

/** Running right now, and the caller only ever answered. */
const LIVE = entry({
  id: 71,
  title: "Ensayo general de la banda",
  time: "19:30",
  state: "IN_PROGRESS",
  face: "live",
  response: "INVITED",
});

/** Called off, with an answer that says the caller was not coming anyway. */
const CANCELLED = entry({
  id: 73,
  title: "Ensayo de cuerda",
  time: "20:00",
  state: "CANCELLED",
  face: "preview",
  response: "DENIED",
});

const BY_DATE: Record<string, RehearsalAgendaEntry[]> = {
  [SELECTED]: [OPEN, DONE],
  [TODAY]: [LIVE],
  "2026-03-21": [CANCELLED],
};

/**
 * The grid of March 2026, Monday first, as the data layer builds it: six rows that start on
 * 23 February and end on 5 April.
 */
function cells(
  rehearsals: Record<string, RehearsalAgendaEntry[]> = BY_DATE,
): RehearsalDayCell[] {
  const first = Date.UTC(2026, 1, 23);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(first + index * 86_400_000);
    const key = date.toISOString().slice(0, 10);

    return {
      date: key,
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === 2,
      today: key === TODAY,
      rehearsals: rehearsals[key] ?? [],
    };
  });
}

/** The month as the page hands it to the screen. */
function agendaView(
  overrides: Partial<RehearsalAgendaView> & {
    rehearsals?: Record<string, RehearsalAgendaEntry[]>;
  } = {},
): RehearsalAgendaView {
  const { rehearsals = BY_DATE, ...rest } = overrides;
  const all = cells(rehearsals).flatMap((cell) => cell.rehearsals);

  return {
    month: "2026-03",
    today: TODAY,
    cells: cells(rehearsals),
    counters: {
      total: all.length,
      scheduled: 0,
      live: 0,
      after: all.filter((row) => row.open).length,
      done: 0,
      cancelled: 0,
      open: all.filter((row) => row.open).length,
    },
    ...rest,
  };
}

/** The sheet of the selected rehearsal, read-only, as the page hands it over. */
const DETAIL: RehearsalDetailView = {
  id: OPEN.id,
  title: OPEN.title,
  comment: "",
  date: "2026-03-09T17:00:00Z",
  duration: "01:30:00",
  state: "FINALIZED",
  face: "after",
  venue: null,
  groupIds: [4],
  roster: [
    {
      personId: 11,
      name: "Marta Alcaraz",
      response: "CONFIRMED",
      mark: "PENDING",
    },
  ],
  counters: {
    convoked: 1,
    confirmed: 1,
    denied: 0,
    unanswered: 0,
    attended: 0,
    missed: 0,
    marked: 0,
    unmarked: 1,
  },
  viewer: {
    convoked: true,
    response: "CONFIRMED",
    mark: "PENDING",
    mayMark: false,
  },
};

function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string;
}

/** The screen as the page renders it, on the day that carries both a finalized and a live one. */
function renderAgenda(
  overrides: {
    agenda?: RehearsalAgendaView | null;
    detail?: RehearsalDetailView | null;
    selectedDate?: string;
    selectedId?: number | null;
  } = {},
) {
  return renderWithI18n(
    <RehearsalAgenda
      agenda={overrides.agenda === undefined ? agendaView() : overrides.agenda}
      detail={overrides.detail === undefined ? DETAIL : overrides.detail}
      selectedDate={overrides.selectedDate ?? SELECTED}
      selectedId={
        overrides.selectedId === undefined ? OPEN.id : overrides.selectedId
      }
    />,
  );
}

/** The chip of one rehearsal in the month grid, found by the name it reads out. */
function chip(name: string): HTMLElement {
  return screen.getByRole("link", { name });
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  mocks.push.mockClear();
});

describe("RehearsalAgenda month", () => {
  it("paints one chip per rehearsal of the month, with its time and its title", () => {
    renderAgenda();

    expect(
      chip(
        `${OPEN.time} ${OPEN.title} ${t("dashboard.rehearsals.month.openMark")}`,
      ),
    ).toHaveAttribute(
      "href",
      `/es/dashboard/rehearsals?date=${SELECTED}&id=${OPEN.id}`,
    );
    expect(chip(`${LIVE.time} ${LIVE.title}`)).toHaveAttribute(
      "href",
      `/es/dashboard/rehearsals?date=${TODAY}&id=${LIVE.id}`,
    );
    // A rehearsal of a day nobody selected still gets its chip: the grid paints the month.
    expect(chip(`${CANCELLED.time} ${CANCELLED.title}`)).toBeInTheDocument();
  });

  it("marks «sin cerrar» exactly the finalized rehearsal nobody recorded", () => {
    renderAgenda();
    const openMark = t("dashboard.rehearsals.month.openMark");

    // The marker travels inside the chip of the rehearsal it belongs to.
    expect(chip(`${OPEN.time} ${OPEN.title} ${openMark}`)).toBeInTheDocument();
    // A recorded and a running rehearsal are closed: their chips read without it.
    expect(chip(`${DONE.time} ${DONE.title}`)).toBeInTheDocument();
    expect(chip(`${LIVE.time} ${LIVE.title}`)).toBeInTheDocument();
    // The marker is a dot that carries its meaning in the accessible name: chips have one line for
    // the time and one for the title, and a third line of text does not fit two rehearsals in a cell.
    expect(screen.getAllByLabelText(openMark)).toHaveLength(1);
  });

  it("moves between months through links, never through its own state", () => {
    renderAgenda();

    expect(
      screen.getByRole("link", {
        name: t("dashboard.rehearsals.month.previous"),
      }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals?month=2026-02");
    expect(
      screen.getByRole("link", { name: t("dashboard.rehearsals.month.next") }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals?month=2026-04");
  });

  it("offers a Today link that lands on the agenda's today", () => {
    renderAgenda();

    expect(
      screen.getByRole("link", {
        name: t("dashboard.rehearsals.month.today"),
      }),
    ).toHaveAttribute("href", `/es/dashboard/rehearsals?date=${TODAY}`);
  });

  it("jumps to another month through the month selector", async () => {
    const user = userEvent.setup();
    renderAgenda();

    await user.click(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.month.picker.month"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "abril" }));

    expect(mocks.push).toHaveBeenCalledWith(
      "/es/dashboard/rehearsals?month=2026-04",
    );
  });

  it("jumps to another year through the year selector, keeping the shown month", async () => {
    const user = userEvent.setup();
    renderAgenda();

    await user.click(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.month.picker.year"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "2027" }));

    expect(mocks.push).toHaveBeenCalledWith(
      "/es/dashboard/rehearsals?month=2027-03",
    );
  });

  it("selects a day through the day itself, so an empty day is reachable", () => {
    renderAgenda();

    const day = screen
      .getAllByRole("link", { name: "11" })
      .map((link) => link.getAttribute("href"));

    expect(day).toContain("/es/dashboard/rehearsals?date=2026-03-11");
  });
});

describe("RehearsalAgenda day list", () => {
  it("shows the state of the rehearsal and the viewer's own answer together", () => {
    renderAgenda();

    const rows = screen.getAllByRole("link", {
      name: `${OPEN.time} ${OPEN.title} ${t("dashboard.rehearsals.state.FINALIZED")} ${t("dashboard.rehearsals.response.CONFIRMED")}`,
    });

    // One row per breakpoint: the phone list and the panel's selector.
    expect(rows).toHaveLength(2);
  });

  it("adds the recorded mark beside the answer, without losing either", () => {
    renderAgenda();

    expect(
      screen.getAllByRole("link", {
        name: `${DONE.time} ${DONE.title} ${t("dashboard.rehearsals.state.FINALIZED")} ${t("dashboard.rehearsals.response.CONFIRMED")} ${t("dashboard.rehearsals.attendance.ATTENDED")}`,
      }),
    ).toHaveLength(2);
  });

  it("links to the panel from md up and to the sheet's own page below it", () => {
    renderAgenda();

    const hrefs = screen
      .getAllByRole("link", {
        name: `${OPEN.time} ${OPEN.title} ${t("dashboard.rehearsals.state.FINALIZED")} ${t("dashboard.rehearsals.response.CONFIRMED")}`,
      })
      .map((row) => row.getAttribute("href"))
      .sort();

    expect(hrefs).toEqual([
      `/es/dashboard/rehearsals/${OPEN.id}`,
      `/es/dashboard/rehearsals?date=${SELECTED}&id=${OPEN.id}`,
    ]);
  });

  it("embeds the attendance sheet of the selected rehearsal", () => {
    renderAgenda();

    expect(
      // The page owns the h1; the sheet embedded under it is an h2.
      screen.getByRole("heading", { level: 2, name: OPEN.title }),
    ).toBeInTheDocument();
    // The sheet paints its roster twice — rows below md, a table from md up.
    expect(screen.getAllByText("Marta Alcaraz")).toHaveLength(2);
  });

  it("shows the embedded sheet from md up instead of hiding it until xl", () => {
    renderAgenda();

    const heading = screen.getByRole("heading", {
      level: 2,
      name: OPEN.title,
    });
    const wrapper = heading.closest(".md\\:block");

    expect(wrapper).not.toBeNull();
    expect(wrapper).toHaveClass("hidden", "md:block");
    expect(wrapper).not.toHaveClass("xl:block");
  });

  it("offers the edit link on the embedded sheet when the viewer may mark", () => {
    renderAgenda({
      detail: {
        ...DETAIL,
        viewer: { ...DETAIL.viewer, mayMark: true },
      },
    });

    expect(
      screen.getByRole("link", { name: t("dashboard.rehearsals.edit") }),
    ).toHaveAttribute("href", `/es/dashboard/rehearsals/${OPEN.id}/edit`);
  });
});

describe("RehearsalAgenda empty states", () => {
  it("offers a day without rehearsals its own way out", () => {
    renderAgenda({
      selectedDate: "2026-03-11",
      selectedId: null,
      detail: null,
    });

    expect(
      screen.getByRole("heading", { name: /no tiene ensayos/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Programar para el/ }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals/new");
  });

  it("tells a month without a single rehearsal what to do, with its action", () => {
    renderAgenda({
      agenda: agendaView({ rehearsals: {} }),
      selectedDate: "2026-03-11",
      selectedId: null,
      detail: null,
    });

    expect(
      screen.getByRole("heading", { name: /No hay ensayos en/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: t("dashboard.rehearsals.empty.monthAction"),
      }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals/new");
    // The month's own empty state is enough: the day one would talk about nothing.
    expect(screen.queryByText(/no tiene ensayos/)).toBeNull();
  });

  it("reports a month the backend could not answer", () => {
    renderAgenda({ agenda: null, detail: null });

    expect(
      screen.getByText(t("dashboard.rehearsals.unavailable")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(
      screen.queryByText(t("dashboard.rehearsals.month.openMark")),
    ).toBeNull();
  });
});

describe("Sidebar", () => {
  it("places the rehearsals entry between inventory and members and marks it current", () => {
    nav.pathname = "/es/dashboard/rehearsals";
    renderWithI18n(<Sidebar />);

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      [
        t("dashboard.nav.overview"),
        t("dashboard.nav.inventory"),
        t("dashboard.nav.rehearsals"),
        t("dashboard.nav.members"),
        t("dashboard.nav.settings"),
      ],
    );
    expect(
      screen.getByRole("link", { name: t("dashboard.nav.rehearsals") }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: t("dashboard.nav.inventory") }),
    ).not.toHaveAttribute("aria-current");
  });

  it("keeps the entry current inside the detail of a rehearsal", () => {
    nav.pathname = "/es/dashboard/rehearsals/70";
    renderWithI18n(<Sidebar />);

    expect(
      screen.getByRole("link", { name: t("dashboard.nav.rehearsals") }),
    ).toHaveAttribute("aria-current", "page");
  });
});
