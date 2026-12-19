import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import RehearsalForm, { type RehearsalFormEdit } from "./RehearsalForm";
import type { RehearsalFormOptions } from "./view";

/**
 * The action and the router are the only two things the form talks to, so both are mocked: the
 * tests decide what the backend answered and then read what the screen did about it.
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

/** The catalog the form offers: two live venues, one deactivated, three live groups, one inactive. */
const OPTIONS: RehearsalFormOptions = {
  venues: [
    { id: 3, label: "Local de ensayo" },
    { id: 9, label: "Local de ensayo" },
    { id: 12, label: "Antiguo almacén", inactive: true },
  ],
  groups: [
    { id: 4, label: "Banda completa" },
    { id: 5, label: "Percusión" },
    { id: 8, label: "Baile" },
    { id: 6, label: "Sección antigua", inactive: true },
  ],
};

/** A rehearsal being edited: every field filled, in the shapes the form works with. */
const EDIT: RehearsalFormEdit = {
  id: 7,
  state: "SCHEDULED",
  attendanceRecorded: false,
  values: {
    title: "Ensayo de percusión",
    comment: "Trabajo de ritmo de la primera parte.",
    date: "2026-03-14",
    time: "19:30",
    duration: "01:30",
    venueId: 9,
    groupIds: [4, 5],
  },
};

function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string;
}

/** Hidden inputs inside a node, by name. */
function hiddenValues(root: ParentNode, name: string): string[] {
  return [
    ...root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`),
  ].map((input) => input.value);
}

/** The form that carries the details of the rehearsal, not the state block's own form. */
function detailForm(): HTMLElement {
  const field = document.querySelector<HTMLInputElement>('input[name="title"]');

  if (field?.form == null) throw new Error("the details form did not render");

  return field.form;
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  mocks.replace.mockClear();
  mocks.received.length = 0;
  mocks.result.current = { status: "idle" };
});

describe("RehearsalForm create", () => {
  it("starts empty and offers no state block", () => {
    renderWithI18n(<RehearsalForm options={OPTIONS} />);

    expect(
      screen.getByRole("heading", {
        name: t("dashboard.rehearsals.form.newTitle"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: t("dashboard.rehearsals.form.title"),
      }),
    ).toHaveValue("");
    expect(
      screen.getByRole("textbox", {
        name: t("dashboard.rehearsals.form.comment"),
      }),
    ).toHaveValue("");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.date")),
    ).toHaveAttribute("type", "date");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.date")),
    ).toHaveValue("");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.time")),
    ).toHaveAttribute("type", "time");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.time")),
    ).toHaveValue("");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.duration")),
    ).toHaveAttribute("type", "time");
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.duration")),
    ).toHaveValue("");
    expect(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.venue"),
      }),
    ).toHaveTextContent(t("dashboard.rehearsals.form.venuePlaceholder"));
    expect(
      screen.getByText(t("dashboard.rehearsals.form.durationHint")),
    ).toBeInTheDocument();

    expect(hiddenValues(document, "operation")).toEqual(["create"]);
    expect(hiddenValues(document, "groupIds")).toEqual([]);
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.submit"),
      }),
    ).toBeInTheDocument();

    // The state block belongs to the edit screen alone.
    expect(
      screen.queryByRole("heading", {
        name: t("dashboard.rehearsals.form.state.title"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.form.state.start"),
      }),
    ).toBeNull();
    expect(
      screen.queryByText(t("dashboard.rehearsals.form.convocationRule")),
    ).toBeNull();
  });
});

describe("RehearsalForm edit", () => {
  it("prefills every field and shows the state block with the convocation rule", () => {
    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    expect(
      screen.getByRole("heading", {
        name: t("dashboard.rehearsals.form.editTitle"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: t("dashboard.rehearsals.form.title"),
      }),
    ).toHaveValue(EDIT.values.title);
    expect(
      screen.getByRole("textbox", {
        name: t("dashboard.rehearsals.form.comment"),
      }),
    ).toHaveValue(EDIT.values.comment);
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.date")),
    ).toHaveValue(EDIT.values.date);
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.time")),
    ).toHaveValue(EDIT.values.time);
    expect(
      screen.getByLabelText(t("dashboard.rehearsals.form.duration")),
    ).toHaveValue(EDIT.values.duration);
    expect(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.venue"),
      }),
    ).toHaveTextContent("Local de ensayo");
    expect(screen.getByText("Banda completa")).toBeInTheDocument();
    expect(screen.getByText("Percusión")).toBeInTheDocument();
    expect(hiddenValues(document, "groupIds")).toEqual(["4", "5"]);
    expect(hiddenValues(detailForm(), "operation")).toEqual(["update"]);
    expect(hiddenValues(detailForm(), "id")).toEqual([String(EDIT.id)]);
    expect(
      screen.getByText(t("dashboard.rehearsals.form.convocationRule")),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.save"),
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: t("dashboard.rehearsals.form.state.title"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.state.SCHEDULED")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        t("dashboard.rehearsals.form.state.scheduledFor", {
          date: "14/03/2026",
          time: EDIT.values.time,
        }),
      ),
    ).toBeInTheDocument();
    // A scheduled rehearsal starts or is cancelled; it cannot be closed.
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.state.start"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.state.cancel"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: t("dashboard.rehearsals.form.state.close"),
      }),
    ).toBeNull();
  });

  it("only offers the transitions the contract allows from that state", () => {
    // Live: close or cancel. Finalized: reopen. Cancelled: reopen.
    const cases = [
      { state: "IN_PROGRESS", shown: ["close", "cancel"], hidden: "start" },
      { state: "FINALIZED", shown: ["reopen"], hidden: "close" },
      { state: "CANCELLED", shown: ["reopen"], hidden: "cancel" },
    ] as const;

    for (const item of cases) {
      const { unmount } = renderWithI18n(
        <RehearsalForm
          options={OPTIONS}
          edit={{ ...EDIT, state: item.state }}
        />,
      );

      for (const label of item.shown) {
        expect(
          screen.getByRole("button", {
            name: t(`dashboard.rehearsals.form.state.${label}`),
          }),
        ).toBeInTheDocument();
      }

      expect(
        screen.queryByRole("button", {
          name: t(`dashboard.rehearsals.form.state.${item.hidden}`),
        }),
      ).toBeNull();

      unmount();
    }
  });

  it("warns about recorded attendance only when the sheet is done", () => {
    const { unmount } = renderWithI18n(
      <RehearsalForm
        options={OPTIONS}
        edit={{ ...EDIT, state: "FINALIZED", attendanceRecorded: true }}
      />,
    );

    expect(
      screen.getByText(t("dashboard.rehearsals.form.attendanceTitle")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.rehearsals.form.attendanceBody")),
    ).toBeInTheDocument();
    unmount();

    renderWithI18n(
      <RehearsalForm
        options={OPTIONS}
        edit={{ ...EDIT, state: "FINALIZED", attendanceRecorded: false }}
      />,
    );

    expect(
      screen.queryByText(t("dashboard.rehearsals.form.attendanceTitle")),
    ).toBeNull();
  });

  it("keeps what the leader typed when the write is rejected", async () => {
    const user = userEvent.setup();
    const typed = {
      title: "Ensayo que no quiero volver a escribir",
      comment: "Un comentario largo",
      date: "2026-12-22",
      time: "19:00",
      duration: "01:45",
      venueId: 4,
      groupIds: [2],
    };
    mocks.result.current = { status: "error", code: "pastDate", values: typed };

    const { container } = renderWithI18n(
      <RehearsalForm options={OPTIONS} edit={EDIT} />,
    );
    await user.click(
      screen.getByRole("button", { name: t("dashboard.rehearsals.form.save") }),
    );
    await screen.findByText(t("dashboard.rehearsals.form.errors.pastDate"));

    for (const name of ["title", "comment", "date", "time", "duration"]) {
      const field = container.querySelector<
        HTMLInputElement | HTMLTextAreaElement
      >(`[name="${name}"]`);
      expect(field?.value).toBe(typed[name as keyof typeof typed] as string);
    }
  });

  it("renders the action's validation code under the field it names and stays put", async () => {
    const user = userEvent.setup();
    mocks.result.current = { status: "error", code: "invalidDate" };

    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.save"),
      }),
    );

    const message = await screen.findByText(
      t("dashboard.rehearsals.form.errors.invalidDate"),
    );
    const dateField = screen.getByLabelText(
      t("dashboard.rehearsals.form.date"),
    );

    expect(message).toHaveAttribute("role", "alert");
    expect(dateField).toHaveAttribute("aria-invalid", "true");
    expect(dateField).toHaveAttribute("aria-describedby", message.id);
    // The failure belongs to one field: no banner repeats it, and nothing navigates.
    expect(screen.queryByText(t("dashboard.forms.errors.invalid"))).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("reports a failure no field owns through the shared banner", async () => {
    const user = userEvent.setup();
    mocks.result.current = {
      status: "error",
      code: "offline",
      detail: "fetch failed",
    };

    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.save"),
      }),
    );

    const banner = await screen.findByText(t("dashboard.forms.errors.offline"));

    expect(banner).toBeInTheDocument();
    expect(screen.getByText("fetch failed")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("replaces the history entry so Back does not return to the submitted form", async () => {
    const user = userEvent.setup();
    mocks.result.current = { status: "idle", rehearsalId: 7 };

    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.save"),
      }),
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/es/dashboard/rehearsals/7"),
    );
  });

  it("sends the state transition the pressed action names", async () => {
    const user = userEvent.setup();
    mocks.result.current = { status: "idle", rehearsalId: 7 };

    renderWithI18n(
      <RehearsalForm
        options={OPTIONS}
        edit={{ ...EDIT, state: "IN_PROGRESS" }}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.state.close"),
      }),
    );

    const sent = mocks.received.at(-1);

    expect(sent?.get("operation")).toBe("state");
    expect(sent?.get("state")).toBe("FINALIZED");
    expect(sent?.get("id")).toBe(String(EDIT.id));
  });

  it("asks before cancelling and sends nothing when dismissed", async () => {
    const user = userEvent.setup();
    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.state.cancel"),
      }),
    );

    expect(mocks.received).toHaveLength(0);

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.form.state.cancelConfirm.title"),
    });
    expect(
      within(dialog).getByText(
        t("dashboard.rehearsals.form.state.cancelConfirm.body"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: t("dashboard.forms.cancel") }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.received).toHaveLength(0);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("submits CANCELLED only after confirming", async () => {
    const user = userEvent.setup();
    mocks.result.current = { status: "idle", rehearsalId: 7 };

    renderWithI18n(
      <RehearsalForm
        options={OPTIONS}
        edit={{ ...EDIT, state: "IN_PROGRESS" }}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.state.cancel"),
      }),
    );
    expect(mocks.received).toHaveLength(0);

    const dialog = screen.getByRole("dialog", {
      name: t("dashboard.rehearsals.form.state.cancelConfirm.title"),
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: t("dashboard.rehearsals.form.state.cancelConfirm.confirm"),
      }),
    );

    await waitFor(() => expect(mocks.received).toHaveLength(1));

    const sent = mocks.received[0];
    expect(sent.get("operation")).toBe("state");
    expect(sent.get("state")).toBe("CANCELLED");
    expect(sent.get("id")).toBe(String(EDIT.id));
    expect(sent.get("lng")).toBe("es");
  });

  it("keeps start, close and reopen immediate", async () => {
    const user = userEvent.setup();
    mocks.result.current = { status: "idle", rehearsalId: 7 };

    const cases = [
      { state: "SCHEDULED", label: "start", target: "IN_PROGRESS" },
      { state: "IN_PROGRESS", label: "close", target: "FINALIZED" },
      { state: "FINALIZED", label: "reopen", target: "IN_PROGRESS" },
      { state: "CANCELLED", label: "reopen", target: "SCHEDULED" },
    ] as const;

    for (const item of cases) {
      mocks.received.length = 0;
      const { unmount } = renderWithI18n(
        <RehearsalForm
          options={OPTIONS}
          edit={{ ...EDIT, state: item.state }}
        />,
      );

      await user.click(
        screen.getByRole("button", {
          name: t(`dashboard.rehearsals.form.state.${item.label}`),
        }),
      );

      await waitFor(() => expect(mocks.received).toHaveLength(1));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(mocks.received[0].get("state")).toBe(item.target);
      unmount();
    }
  });
});

describe("RehearsalForm groups", () => {
  it("adds and removes a chip, posting one groupIds field per convoked group", async () => {
    const user = userEvent.setup();

    renderWithI18n(<RehearsalForm options={OPTIONS} edit={EDIT} />);

    await user.click(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.groups"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Baile" }));

    expect(hiddenValues(document, "groupIds")).toEqual(["4", "5", "8"]);
    expect(screen.getByText("Baile")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.rehearsals.form.groupRemove", {
          name: "Banda completa",
        }),
      }),
    );

    expect(hiddenValues(document, "groupIds")).toEqual(["5", "8"]);
    expect(screen.queryByText("Banda completa")).toBeNull();
    // The venue picker and the group picker stay separate controls.
    expect(within(document.body).getAllByRole("combobox")).toHaveLength(2);
  });
});

describe("RehearsalForm catalog filtering", () => {
  it("never offers an unattached inactive venue or group on create", async () => {
    const user = userEvent.setup();
    const inactive = ` · ${t("dashboard.forms.inactive")}`;

    renderWithI18n(<RehearsalForm options={OPTIONS} />);

    await user.click(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.venue"),
      }),
    );
    expect(
      screen.getAllByRole("option", { name: "Local de ensayo" }),
    ).toHaveLength(2);
    expect(
      screen.queryByRole("option", { name: `Antiguo almacén${inactive}` }),
    ).toBeNull();

    await user.click(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.groups"),
      }),
    );
    expect(
      screen.queryByRole("option", { name: "Banda completa" }),
    ).not.toBeNull();
    expect(
      screen.queryByRole("option", { name: `Sección antigua${inactive}` }),
    ).toBeNull();
  });

  it("keeps an inactive venue and group the rehearsal is already associated with, marked inactive", () => {
    const inactive = ` · ${t("dashboard.forms.inactive")}`;

    renderWithI18n(
      <RehearsalForm
        options={OPTIONS}
        edit={{
          ...EDIT,
          values: { ...EDIT.values, venueId: 12, groupIds: [4, 6] },
        }}
      />,
    );

    expect(
      screen.getByRole("combobox", {
        name: t("dashboard.rehearsals.form.venue"),
      }),
    ).toHaveTextContent(`Antiguo almacén${inactive}`);
    expect(screen.getByText(`Sección antigua${inactive}`)).toBeInTheDocument();
    expect(hiddenValues(document, "groupIds")).toEqual(["4", "6"]);
  });
});
