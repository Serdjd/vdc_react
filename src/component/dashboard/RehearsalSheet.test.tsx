import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import RehearsalSheet from "./RehearsalSheet";
import { type RehearsalActionState, rehearsalAction } from "./rehearsal-action";
import type {
  RehearsalDetailView,
  RehearsalFace,
  RehearsalRosterRow,
  RehearsalState,
} from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

vi.mock("./rehearsal-action", () => ({
  rehearsalAction: vi.fn(async () => ({ status: "idle" })),
}));

beforeEach(() => {
  vi.mocked(rehearsalAction).mockReset();
  vi.mocked(rehearsalAction).mockImplementation(async () => ({
    status: "idle",
  }));
});

/** 19:30 in the band's timezone, the hour the header has to print. */
const DATE = "2026-03-14T18:30:00Z";

/** Nobody marked anything yet: the shape of a rehearsal that is not over, or is not closed. */
const UNMARKED: RehearsalRosterRow[] = [
  {
    personId: 11,
    name: "Marta Alcaraz",
    response: "CONFIRMED",
    mark: "PENDING",
  },
  {
    personId: 12,
    name: "Iván Garrido",
    response: "INVITED",
    mark: "PENDING",
  },
  {
    personId: 13,
    name: "Lucía Ferrer",
    response: "DENIED",
    mark: "PENDING",
  },
  {
    personId: 14,
    name: "Rubén Domingo",
    response: "INVITED",
    mark: "PENDING",
  },
  {
    personId: 15,
    name: "Paula Ibáñez",
    response: "CONFIRMED",
    mark: "PENDING",
  },
];

/** A recorded sheet: two attended, three missed, and one confirmation that did not show up. */
const RECORDED: RehearsalRosterRow[] = [
  {
    personId: 11,
    name: "Marta Alcaraz",
    response: "CONFIRMED",
    mark: "ATTENDED",
  },
  {
    personId: 12,
    name: "Iván Garrido",
    response: "CONFIRMED",
    mark: "MISSES",
  },
  {
    personId: 13,
    name: "Lucía Ferrer",
    response: "DENIED",
    mark: "MISSES",
  },
  {
    personId: 14,
    name: "Rubén Domingo",
    response: "INVITED",
    mark: "MISSES",
  },
  {
    personId: 15,
    name: "Paula Ibáñez",
    response: "CONFIRMED",
    mark: "ATTENDED",
  },
];

/** The figures of the roster, as `rosterCounters` reads them. */
function countersFor(roster: readonly RehearsalRosterRow[]) {
  const counters = {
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

/** The state each face is derived from, so no test invents a state the contract lacks. */
const STATE_OF: Record<RehearsalFace, RehearsalState> = {
  preview: "SCHEDULED",
  live: "IN_PROGRESS",
  after: "FINALIZED",
  done: "FINALIZED",
};

function detailFor({
  face,
  mayMark = true,
  roster = UNMARKED,
  convoked = false,
}: {
  face: RehearsalFace;
  mayMark?: boolean;
  roster?: RehearsalRosterRow[];
  convoked?: boolean;
}): RehearsalDetailView {
  return {
    id: 7,
    title: "Ensayo general de la banda",
    comment: "Con uniforme completo.",
    date: DATE,
    duration: "02:00:00",
    state: STATE_OF[face],
    face,
    venue: {
      id: 3,
      name: "Local de ensayo",
      point: { latitude: 39.4699, longitude: -0.3763 },
    },
    groupIds: [4],
    roster,
    counters: countersFor(roster),
    viewer: {
      convoked,
      response: convoked ? "INVITED" : null,
      mark: convoked ? "PENDING" : null,
      mayMark,
    },
  };
}

function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string;
}

/** The rows the sheet paints below `md`: the only `ul` of the screen. */
function mobileRows(): HTMLElement {
  return screen.getByRole("list");
}

/** The rows the sheet paints from `md` up. */
function tableRows(): HTMLElement {
  return screen.getByRole("table");
}

/** The two-mark control of one person, found by the label the sheet gives it. */
function markGroup(name: string): HTMLElement {
  return within(mobileRows()).getByRole("group", {
    name: t("dashboard.rehearsals.markLabel", { name }),
  });
}

function markValue(
  group: HTMLElement,
  mark: "ATTENDED" | "MISSES",
): string | null {
  return within(group)
    .getByRole("button", {
      name: t(`dashboard.rehearsals.attendance.${mark}`),
    })
    .getAttribute("aria-pressed");
}

beforeAll(async () => {
  await i18nReady;
});

describe("RehearsalSheet preview", () => {
  it("shows every answer and offers no mark to anybody", () => {
    renderWithI18n(
      <RehearsalSheet
        detail={detailFor({ face: "preview", mayMark: false })}
      />,
    );
    const rows = within(mobileRows());

    expect(
      rows.getAllByText(t("dashboard.rehearsals.response.CONFIRMED")),
    ).toHaveLength(2);
    expect(
      rows.getByText(t("dashboard.rehearsals.response.DENIED")),
    ).toBeInTheDocument();
    expect(
      rows.getAllByText(t("dashboard.rehearsals.response.INVITED")),
    ).toHaveLength(2);
    expect(rows.queryAllByRole("group")).toHaveLength(0);
    expect(
      within(tableRows()).queryByRole("columnheader", {
        name: t("dashboard.rehearsals.panel.progress.marked"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    ).toBeNull();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.previewNote")),
    ).toBeInTheDocument();
  });

  it("counts who is coming, who is not and who never answered", () => {
    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "preview" })} />);

    expect(
      screen.getByText(t("dashboard.rehearsals.panel.summary.going")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.summary.notGoing")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.summary.unanswered")),
    ).toBeInTheDocument();
  });
});

describe("RehearsalSheet live", () => {
  it("offers exactly the two marks per person and reflects the stored one", () => {
    // One mark already taken while the rehearsal runs, the rest still unmarked.
    const roster: RehearsalRosterRow[] = RECORDED.map((row) => ({
      ...row,
      mark: row.personId === 11 ? "ATTENDED" : "PENDING",
    }));
    renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "live", roster })} />,
    );

    expect(
      within(mobileRows()).getAllByRole("button", {
        name: t("dashboard.rehearsals.attendance.ATTENDED"),
      }),
    ).toHaveLength(roster.length);
    expect(
      within(mobileRows()).getAllByRole("button", {
        name: t("dashboard.rehearsals.attendance.MISSES"),
      }),
    ).toHaveLength(roster.length);
    // The five-value control of the wire never reaches the screen (S13).
    expect(
      within(mobileRows()).queryByRole("button", {
        name: t("dashboard.rehearsals.response.CONFIRMED"),
      }),
    ).toBeNull();
    expect(markGroup("Marta Alcaraz")).toBeInTheDocument();
    expect(markValue(markGroup("Marta Alcaraz"), "ATTENDED")).toBe("true");
    expect(markValue(markGroup("Iván Garrido"), "ATTENDED")).toBe("false");
  });

  it("posts the mark the leader chose, and PENDING when pressed again", async () => {
    const user = userEvent.setup();
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "live" })} />,
    );
    const group = markGroup("Lucía Ferrer");
    const field = container.querySelector<HTMLInputElement>(
      'input[name="mark-13"]',
    );

    expect(field?.value).toBe("");
    await user.click(
      within(group).getByRole("button", {
        name: t("dashboard.rehearsals.attendance.MISSES"),
      }),
    );
    expect(field?.value).toBe("MISSES");
    expect(markValue(group, "MISSES")).toBe("true");

    await user.click(
      within(group).getByRole("button", {
        name: t("dashboard.rehearsals.attendance.MISSES"),
      }),
    );
    expect(field?.value).toBe("PENDING");
    expect(markValue(group, "MISSES")).toBe("false");
  });

  it("sends the whole list back, one row per convoked person", () => {
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "live" })} />,
    );

    expect(container.querySelectorAll('input[name="personId"]')).toHaveLength(
      UNMARKED.length,
    );
    expect(
      container.querySelector<HTMLInputElement>('input[name="stored-13"]')
        ?.value,
    ).toBe("PENDING");
    expect(
      screen.getByText(
        t("dashboard.rehearsals.panel.progress.count", {
          done: 0,
          total: UNMARKED.length,
        }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.notes.saveAll")),
    ).toBeInTheDocument();
  });

  it("marks everybody as attended from the bulk action", async () => {
    const user = userEvent.setup();
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "live" })} />,
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.markAll"),
      }),
    );

    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-14"]')?.value,
    ).toBe("ATTENDED");
    expect(markValue(markGroup("Rubén Domingo"), "ATTENDED")).toBe("true");
  });
});

describe("RehearsalSheet after", () => {
  it("proposes the convocation, keeps the sheet open and asks to register", () => {
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "after" })} />,
    );

    // A confirmation proposes attended; everyone else proposes missed.
    expect(markValue(markGroup("Marta Alcaraz"), "ATTENDED")).toBe("true");
    expect(markValue(markGroup("Iván Garrido"), "MISSES")).toBe("true");
    // Correcting still shows what each person had answered, so the leader compares the two acts.
    expect(
      within(mobileRows()).getByText(t("dashboard.rehearsals.response.DENIED")),
    ).toBeInTheDocument();
    expect(markValue(markGroup("Rubén Domingo"), "MISSES")).toBe("true");
    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-11"]')?.value,
    ).toBe("ATTENDED");
    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-14"]')?.value,
    ).toBe("MISSES");

    expect(
      screen.getByText(t("dashboard.rehearsals.panel.notRecorded")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.notes.proposal")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.progress.proposed")),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.register"),
      }),
    ).toBeInTheDocument();
  });

  it("discards the proposal back to an untouched sheet", async () => {
    const user = userEvent.setup();
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "after" })} />,
    );

    await user.click(
      within(markGroup("Marta Alcaraz")).getByRole("button", {
        name: t("dashboard.rehearsals.attendance.MISSES"),
      }),
    );
    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-11"]')?.value,
    ).toBe("MISSES");

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.repropose"),
      }),
    );
    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-11"]')?.value,
    ).toBe("ATTENDED");
  });
});

describe("RehearsalSheet done", () => {
  it("reads the mark and the answer of each person, with the correction alone", () => {
    renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "done", roster: RECORDED })} />,
    );
    const rows = within(mobileRows());

    expect(rows.queryAllByRole("group")).toHaveLength(0);
    expect(
      rows.getAllByText(t("dashboard.rehearsals.attendance.ATTENDED")),
    ).toHaveLength(2);
    expect(
      rows.getAllByText(t("dashboard.rehearsals.attendance.MISSES")),
    ).toHaveLength(3);
    // The answer stays readable: the mark never erases what the musician said.
    expect(
      rows.getAllByText(t("dashboard.rehearsals.response.CONFIRMED")),
    ).toHaveLength(3);
    expect(
      rows.getByText(t("dashboard.rehearsals.response.DENIED")),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        t("dashboard.rehearsals.panel.summary.attended", { count: 2 }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        t("dashboard.rehearsals.panel.summary.missed", { count: 3 }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.recorded")),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.correct"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    ).toBeNull();
    // One confirmation was not honoured: that is the figure the leader looks for.
    expect(screen.getByText(/1 de 3/)).toBeInTheDocument();
  });

  it("reopens the two marks with the recorded ones and closes again on discard", async () => {
    const user = userEvent.setup();
    const { container } = renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "done", roster: RECORDED })} />,
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.correct"),
      }),
    );

    expect(markValue(markGroup("Marta Alcaraz"), "ATTENDED")).toBe("true");
    expect(markValue(markGroup("Iván Garrido"), "MISSES")).toBe("true");
    expect(
      container.querySelector<HTMLInputElement>('input[name="mark-11"]')?.value,
    ).toBe("ATTENDED");
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.correct.save"),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(t("dashboard.rehearsals.correct.note")));

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.correct.discard"),
      }),
    );

    expect(within(mobileRows()).queryAllByRole("group")).toHaveLength(0);
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.correct"),
      }),
    ).toBeInTheDocument();
  });
});

describe("RehearsalSheet read-only viewer", () => {
  it("shows the sheet but no write control when the viewer may not mark", () => {
    renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "live", mayMark: false })} />,
    );

    expect(within(mobileRows()).queryAllByRole("group")).toHaveLength(0);
    expect(
      screen.getByText(t("dashboard.rehearsals.empty.readOnlyTitle")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.empty.readOnlyBody")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.empty.readOnlyTag")),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    ).toBeNull();
    expect(
      within(mobileRows()).getAllByText(
        t("dashboard.rehearsals.response.CONFIRMED"),
      ),
    ).toHaveLength(2);
  });

  it("hides the correction on a recorded sheet the viewer cannot change", () => {
    renderWithI18n(
      <RehearsalSheet
        detail={detailFor({ face: "done", roster: RECORDED, mayMark: false })}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.correct"),
      }),
    ).toBeNull();
    expect(
      screen.getByText(t("dashboard.rehearsals.empty.readOnlyTitle")),
    ).toBeInTheDocument();
  });
});

describe("RehearsalSheet answer", () => {
  it("gives the convoked musician their two answers, not a mark", () => {
    const { container } = renderWithI18n(
      <RehearsalSheet
        detail={detailFor({ face: "preview", convoked: true })}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: t("dashboard.rehearsals.answer.label"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.answer.cardConfirm"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.answer.cardDecline"),
      }),
    ).toBeInTheDocument();

    const operations = [
      ...container.querySelectorAll<HTMLInputElement>(
        'input[name="operation"]',
      ),
    ].map((input) => input.value);
    expect(operations).toEqual(["respond", "respond"]);
    expect(container.querySelectorAll('input[name^="mark-"]')).toHaveLength(0);
  });

  it("is absent for a viewer with no row in the roster", () => {
    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "preview" })} />);

    expect(
      screen.queryByRole("heading", {
        name: t("dashboard.rehearsals.answer.label"),
      }),
    ).toBeNull();
  });
});

describe("RehearsalSheet header", () => {
  it("prints the band's wall clock, the duration and the venue", () => {
    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "preview" })} />);

    expect(screen.getByText(/14\/03\/2026 · 19:30 · 02:00 h/));
    expect(
      screen.getByRole("link", {
        name: new RegExp(t("dashboard.rehearsals.openLocation")),
      }),
    ).toHaveAttribute("href", expect.stringContaining("39.4699,-0.3763"));
    expect(
      screen.getByText(t("dashboard.rehearsals.panel.convoked", { count: 5 })),
    ).toBeInTheDocument();
  });

  it("renders the unavailable treatment when the read answered nothing", () => {
    renderWithI18n(<RehearsalSheet detail={null} />);

    expect(
      screen.getByText(t("dashboard.rehearsals.unavailable")),
    ).toBeInTheDocument();
  });
});

describe("RehearsalSheet edit link", () => {
  it("links to the edit screen when the viewer may mark", () => {
    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "preview" })} />);

    expect(
      screen.getByRole("link", { name: t("dashboard.rehearsals.edit") }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals/7/edit");
  });

  it("hides the edit link when the viewer may not mark", () => {
    renderWithI18n(
      <RehearsalSheet
        detail={detailFor({ face: "preview", mayMark: false })}
      />,
    );

    expect(
      screen.queryByRole("link", { name: t("dashboard.rehearsals.edit") }),
    ).toBeNull();
  });
});

describe("RehearsalSheet save feedback", () => {
  it("confirms a saved attendance and clears it on the next submit", async () => {
    const user = userEvent.setup();
    vi.mocked(rehearsalAction).mockResolvedValueOnce({
      status: "idle",
      rehearsalId: 7,
      saved: "attendance",
    });

    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "live" })} />);

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    );

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(
      t("dashboard.rehearsals.attendance.saved"),
    );

    let resolveNext!: (state: RehearsalActionState) => void;
    vi.mocked(rehearsalAction).mockImplementationOnce(
      () =>
        new Promise<RehearsalActionState>((resolve) => {
          resolveNext = resolve;
        }),
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.panel.actions.save"),
      }),
    );
    await waitFor(() => expect(resolveNext).toBeTypeOf("function"));

    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      resolveNext({ status: "error", code: "invalidMarks" });
    });
    await screen.findByText(t("dashboard.rehearsals.action.invalidMarks"));
  });

  it("confirms a saved answer and clears it on the next submit", async () => {
    const user = userEvent.setup();
    vi.mocked(rehearsalAction).mockResolvedValueOnce({
      status: "idle",
      rehearsalId: 7,
      saved: "response",
    });

    renderWithI18n(
      <RehearsalSheet
        detail={detailFor({ face: "preview", convoked: true })}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.answer.cardConfirm"),
      }),
    );

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(t("dashboard.rehearsals.answer.saved"));

    let resolveNext!: (state: RehearsalActionState) => void;
    vi.mocked(rehearsalAction).mockImplementationOnce(
      () =>
        new Promise<RehearsalActionState>((resolve) => {
          resolveNext = resolve;
        }),
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.answer.cardDecline"),
      }),
    );
    await waitFor(() => expect(resolveNext).toBeTypeOf("function"));

    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      resolveNext({ status: "error", code: "missingResponse" });
    });
    await screen.findByText(t("dashboard.rehearsals.action.missingResponse"));
  });
});

describe("RehearsalSheet back link", () => {
  it("renders no back link when the agenda embeds the sheet", () => {
    renderWithI18n(<RehearsalSheet detail={detailFor({ face: "preview" })} />);

    expect(
      screen.queryByRole("link", {
        name: new RegExp(t("dashboard.rehearsals.back")),
      }),
    ).toBeNull();
  });

  it("links back to the agenda on the rehearsal detail page", () => {
    renderWithI18n(
      <RehearsalSheet detail={detailFor({ face: "preview" })} backLink />,
    );

    expect(
      screen.getByRole("link", {
        name: new RegExp(t("dashboard.rehearsals.back")),
      }),
    ).toHaveAttribute("href", "/es/dashboard/rehearsals");
  });
});
