import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import RehearsalActions from "./RehearsalActions";
import type {
  Option,
  RehearsalDetailView,
  RehearsalRosterRow,
  RehearsalState,
} from "./view";

/**
 * The two things the panel talks to are mocked: the action (so a test decides what the backend
 * answered and reads exactly what travelled) and the router (so a delete can prove where it left).
 */
const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  result: { current: { status: "idle" } as Record<string, unknown> },
  received: [] as FormData[],
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("./rehearsal-action", () => ({
  rehearsalAction: vi.fn(async (_previous: unknown, formData: FormData) => {
    mocks.received.push(formData);

    return mocks.result.current;
  }),
}));

/** 19:30 in the band's timezone on 14 March 2026, the hour and day the facts have to print. */
const DATE = "2026-03-14T18:30:00Z";

/** A rehearsal three people are convoked to: two marks already recorded, one answered `No va`. */
const ROSTER: RehearsalRosterRow[] = [
  {
    personId: 11,
    name: "Marta Alcaraz",
    response: "CONFIRMED",
    mark: "ATTENDED",
  },
  { personId: 12, name: "Iván Garrido", response: "INVITED", mark: "MISSES" },
  { personId: 13, name: "Lucía Ferrer", response: "DENIED", mark: "PENDING" },
];

/** The people that are still out of the rehearsal, as the picker read them. */
const CANDIDATES: Option[] = [
  { id: 21, label: "Sergio Mañas" },
  { id: 22, label: "Alba Nieto" },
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

function detailFor({
  mayMark = true,
  state = "SCHEDULED",
  roster = ROSTER,
}: {
  mayMark?: boolean;
  state?: RehearsalState;
  roster?: RehearsalRosterRow[];
} = {}): RehearsalDetailView {
  return {
    id: 7,
    title: "Ensayo general de la banda",
    comment: "Con uniforme completo.",
    date: DATE,
    duration: "02:00:00",
    state,
    face: "preview",
    venue: {
      id: 3,
      name: "Local de ensayo",
      point: { latitude: 39.4699, longitude: -0.3763 },
    },
    groupIds: [4, 5],
    roster,
    counters: countersFor(roster),
    viewer: {
      convoked: false,
      response: null,
      mark: null,
      mayMark,
    },
  };
}

function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string;
}

/** The trigger that opens the convocation sheet. */
function convocationTrigger(): HTMLElement {
  return screen.getByRole("button", {
    name: t("dashboard.rehearsals.convocation.title"),
  });
}

/** The trigger that opens the delete confirmation. */
function deleteTrigger(): HTMLElement {
  return screen.getByRole("button", {
    name: t("dashboard.rehearsals.remove.action"),
  });
}

/** The people already convoked, in the list the sheet paints below `md`. */
function invitedList(dialog: HTMLElement): HTMLElement {
  return within(dialog).getByRole("list", {
    name: t("dashboard.rehearsals.convocation.invited"),
  });
}

/** The people that can still be added, in the same list. */
function availableList(dialog: HTMLElement): HTMLElement {
  return within(dialog).getByRole("list", {
    name: t("dashboard.rehearsals.convocation.available"),
  });
}

/** The apply button, present whether or not there is anything to send. */
function applyButton(dialog: HTMLElement): HTMLElement {
  return within(dialog).getByRole("button", {
    name: new RegExp(
      `^(${t("dashboard.rehearsals.convocation.apply")}|${t("dashboard.rehearsals.convocation.noChanges")})$`,
    ),
  });
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  mocks.received.length = 0;
  mocks.replace.mockClear();
  mocks.result.current = { status: "idle" };
});

describe("RehearsalActions convocation", () => {
  it("lists who is convoked and who can still be added", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });

    expect(within(invitedList(dialog)).getAllByRole("listitem")).toHaveLength(
      ROSTER.length,
    );
    expect(
      within(invitedList(dialog)).getByText("Marta Alcaraz"),
    ).toBeInTheDocument();
    expect(
      within(invitedList(dialog)).getByText(
        t("dashboard.rehearsals.response.CONFIRMED"),
      ),
    ).toBeInTheDocument();

    expect(within(availableList(dialog)).getAllByRole("listitem")).toHaveLength(
      CANDIDATES.length,
    );
    expect(
      within(availableList(dialog)).getByText("Sergio Mañas"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("table", {
        name: t("dashboard.rehearsals.convocation.invited"),
      }),
    ).toBeInTheDocument();
  });

  it("filters both lists locally and says when nobody matches", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });
    const search = within(dialog).getByLabelText(
      t("dashboard.rehearsals.convocation.searchLabel"),
    );

    await user.type(search, "garrido");

    expect(within(invitedList(dialog)).getAllByRole("listitem")).toHaveLength(
      1,
    );
    expect(within(invitedList(dialog)).queryByText("Marta Alcaraz")).toBeNull();
    expect(
      within(dialog).queryByRole("list", {
        name: t("dashboard.rehearsals.convocation.available"),
      }),
    ).toBeNull();
    expect(
      within(dialog).getByText(
        t("dashboard.rehearsals.convocation.shown", { shown: 1, total: 3 }),
      ),
    ).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "zzz");

    expect(
      within(dialog).getByText(
        t("dashboard.rehearsals.convocation.emptySearch.title", {
          query: "zzz",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("list", {
        name: t("dashboard.rehearsals.convocation.invited"),
      }),
    ).toBeNull();
  });

  it("counts the delta as people are added and taken out, and only enables apply when it moves", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });

    expect(applyButton(dialog)).toBeDisabled();
    expect(applyButton(dialog)).toHaveTextContent(
      t("dashboard.rehearsals.convocation.noChanges"),
    );

    await user.click(
      within(availableList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.addLabel", {
          name: "Sergio Mañas",
        }),
      }),
    );
    await user.click(
      within(invitedList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.removeLabel", {
          name: "Iván Garrido",
        }),
      }),
    );

    const added = t("dashboard.rehearsals.convocation.added", { count: 1 });
    const removed = t("dashboard.rehearsals.convocation.removed", { count: 1 });

    expect(
      within(dialog).getByText(`${added} · ${removed}`),
    ).toBeInTheDocument();
    expect(applyButton(dialog)).toBeEnabled();
    expect(applyButton(dialog)).toHaveTextContent(
      t("dashboard.rehearsals.convocation.apply"),
    );
    expect(
      within(availableList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.addLabel", {
          name: "Sergio Mañas",
        }),
      }),
    ).toHaveAttribute("aria-pressed", "true");

    // The same control takes the change back, so an empty delta is one click away.
    await user.click(
      within(availableList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.addLabel", {
          name: "Sergio Mañas",
        }),
      }),
    );

    expect(within(dialog).getByText(removed)).toBeInTheDocument();
    expect(within(dialog).queryByText(added)).toBeNull();
    expect(applyButton(dialog)).toBeEnabled();

    await user.click(
      within(invitedList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.removeLabel", {
          name: "Iván Garrido",
        }),
      }),
    );

    expect(applyButton(dialog)).toBeDisabled();
    expect(applyButton(dialog)).toHaveTextContent(
      t("dashboard.rehearsals.convocation.noChanges"),
    );
  });

  it("posts exactly the delta as one convocation write and confirms it", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });

    await user.click(
      within(availableList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.addLabel", {
          name: "Alba Nieto",
        }),
      }),
    );
    await user.click(
      within(invitedList(dialog)).getByRole("button", {
        name: t("dashboard.rehearsals.convocation.removeLabel", {
          name: "Lucía Ferrer",
        }),
      }),
    );

    mocks.result.current = {
      status: "idle",
      rehearsalId: 7,
      applied: { added: 1, removed: 1 },
    };

    await user.click(applyButton(dialog));

    await waitFor(() => expect(mocks.received).toHaveLength(1));

    const form = mocks.received[0];

    expect(form.get("operation")).toBe("convocation");
    expect(form.get("id")).toBe("7");
    expect(form.get("lng")).toBe("es");
    expect(form.getAll("addPersonId")).toEqual(["22"]);
    expect(form.getAll("removePersonId")).toEqual(["13"]);

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    expect(
      screen.getByText(
        `${t("dashboard.rehearsals.convocation.added", { count: 1 })} · ${t("dashboard.rehearsals.convocation.removed", { count: 1 })}`,
      ),
    ).toBeInTheDocument();
  });

  it("closes on Escape and gives the focus back to its trigger", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    const trigger = convocationTrigger();

    await user.click(trigger);

    expect(
      screen.getByRole("dialog", {
        name: t("dashboard.rehearsals.convocation.title"),
      }),
    ).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("says the candidates are unavailable when their read failed", async () => {
    const user = userEvent.setup();
    renderWithI18n(<RehearsalActions detail={detailFor()} candidates={null} />);

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });

    expect(within(invitedList(dialog)).getAllByRole("listitem")).toHaveLength(
      ROSTER.length,
    );
    expect(
      within(dialog).getByText(
        t("dashboard.rehearsals.convocation.unavailable"),
      ),
    ).toBeInTheDocument();
  });

  it("does not read a genuinely empty candidate list as unavailable", async () => {
    const user = userEvent.setup();
    renderWithI18n(<RehearsalActions detail={detailFor()} candidates={[]} />);

    await user.click(convocationTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.convocation.title"),
    });

    expect(
      within(dialog).queryByText(
        t("dashboard.rehearsals.convocation.unavailable"),
      ),
    ).toBeNull();
  });
});

describe("RehearsalActions delete", () => {
  it("confirms with the facts, the counts and the cost written", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions
        detail={detailFor({ state: "IN_PROGRESS" })}
        candidates={CANDIDATES}
      />,
    );

    await user.click(deleteTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.remove.title"),
    });

    expect(
      within(dialog).getByText("Ensayo general de la banda"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("14/03/2026 · 19:30 · 02:00 h"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Local de ensayo")).toBeInTheDocument();
    expect(
      within(dialog).getByText(t(`dashboard.rehearsals.state.IN_PROGRESS`)),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        t("dashboard.rehearsals.remove.facts", {
          count: 2,
          convoked: t("dashboard.rehearsals.panel.convoked", { count: 3 }),
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(t("dashboard.rehearsals.remove.warning")),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(t("dashboard.rehearsals.remove.body")),
    ).toBeInTheDocument();
  });

  it("does nothing when the leader cancels", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(deleteTrigger());
    await user.click(
      screen.getByRole("button", { name: t("dashboard.forms.cancel") }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.received).toHaveLength(0);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("closes on Escape and gives focus back to the delete trigger", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    const trigger = deleteTrigger();
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.remove.title"),
    });
    expect(dialog).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(mocks.received).toHaveLength(0);
  });

  it("posts the delete and replaces history so Back does not return to the deleted rehearsal", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <RehearsalActions detail={detailFor()} candidates={CANDIDATES} />,
    );

    await user.click(deleteTrigger());

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.remove.title"),
    });

    mocks.result.current = { status: "idle", rehearsalId: 7 };

    await user.click(
      within(dialog).getByRole("button", {
        name: t("dashboard.rehearsals.remove.confirm"),
      }),
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/es/dashboard/rehearsals"),
    );

    const form = mocks.received[0];

    expect(form.get("operation")).toBe("delete");
    expect(form.get("id")).toBe("7");
    expect(form.get("lng")).toBe("es");
  });
});

describe("RehearsalActions permission", () => {
  it("renders nothing for a viewer that may not mark", () => {
    renderWithI18n(
      <RehearsalActions
        detail={detailFor({ mayMark: false })}
        candidates={CANDIDATES}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.convocation.title"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.remove.action"),
      }),
    ).toBeNull();
  });
});
