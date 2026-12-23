import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import type { InviteActionState } from "./invite-action";
import Members from "./Members";
import type { MemberActionState } from "./member-action";
import type { MemberFormOptions, MemberRow } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

const memberAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: MemberActionState,
      _formData: FormData,
    ): Promise<MemberActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./member-action", () => ({ memberAction }));

const inviteAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: InviteActionState,
      _formData: FormData,
    ): Promise<InviteActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./invite-action", () => ({ inviteAction }));

const ROWS: MemberRow[] = [
  {
    id: 3,
    name: "Jorge Iván Peña",
    phone: "5512345682",
    photoPath: "/photos/3.jpg",
    federated: true,
    group: "Metales",
    tags: [],
    playedInstrumentTypes: ["tuba"],
    holds: { instruments: 1, uniforms: 0 },
    tagRefs: [],
    playedRefs: [{ id: 4, label: "tuba" }],
  },
  {
    id: 7,
    name: "Valeria Núñez",
    phone: null,
    photoPath: null,
    federated: false,
    group: "Color Guard",
    tags: [],
    playedInstrumentTypes: ["flauta"],
    holds: { instruments: 0, uniforms: 2 },
    tagRefs: [],
    playedRefs: [{ id: 9, label: "flauta" }],
  },
];

const OPTIONS: MemberFormOptions = {
  groups: [
    { id: 2, label: "Maderas" },
    { id: 4, label: "Metales" },
  ],
  tags: [{ id: 2, label: "Nuevo" }],
  playedInstrumentTypes: [{ id: 9, label: "flauta" }],
};

/** The create panel, found through the button that opens it. */
async function openCreatePanel(): Promise<HTMLElement> {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: i18n.t("dashboard.forms.member.new") }),
  );

  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.member.newTitle"),
    );
  if (!heading) throw new Error("the create panel is not on the page");

  const panel = heading.closest("section");
  if (!panel) throw new Error("the create panel has no box");

  return panel as HTMLElement;
}

/** The ids of one multi-value field, as the Server Action reads them. */
function hiddenIds(scope: HTMLElement, name: string): number[] {
  return [
    ...scope.querySelectorAll<HTMLInputElement>(
      `input[type="hidden"][name="${name}"]`,
    ),
  ].map((input) => Number(input.value));
}

/** Adds one entry of a tag editor through its own picker. */
async function addChoice(
  scope: HTMLElement,
  label: string,
  option: string,
): Promise<void> {
  const user = userEvent.setup();
  await user.click(within(scope).getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  memberAction.mockClear();
  memberAction.mockImplementation(async () => ({ status: "idle" }));
  inviteAction.mockClear();
  inviteAction.mockImplementation(async () => ({ status: "idle" }));
});

describe("Members list", () => {
  it("draws the four columns and the count of what the list shows", () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);

    expect(
      screen.getAllByRole("columnheader").map((cell) => cell.textContent),
    ).toEqual([
      i18n.t("dashboard.membersPage.columns.name"),
      i18n.t("dashboard.membersPage.columns.group"),
      i18n.t("dashboard.membersPage.columns.instruments"),
      i18n.t("dashboard.membersPage.columns.uniforms"),
    ]);
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 2 })),
    ).toBeInTheDocument();
  });

  it("filters the rows by group and restores them with the all-groups entry", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    // The list paints a navigable row per member below md and the table above it, so the
    // assertions stay on the table and do not count both.
    const table = () => within(screen.getByRole("table"));

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.membersPage.filters.group"),
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Color Guard" }),
    );

    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 1 })),
    ).toBeInTheDocument();
    expect(table().getByText("Valeria Núñez")).toBeInTheDocument();
    expect(table().queryByText("Jorge Iván Peña")).toBeNull();

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.membersPage.filters.group"),
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: i18n.t("dashboard.membersPage.filters.allGroups"),
      }),
    );

    expect(table().getByText("Jorge Iván Peña")).toBeInTheDocument();
  });

  it("paints each member avatar with the proxy photo when there is one and initials otherwise", () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);

    const table = within(screen.getByRole("table"));
    expect(table.getByRole("img", { name: "Jorge Iván Peña" })).toHaveAttribute(
      "src",
      "/api/members/3/photo",
    );
    expect(table.getByText("VN")).toBeInTheDocument();
    expect(table.queryByRole("img", { name: "Valeria Núñez" })).toBeNull();
    // The mobile list carries the same avatars as the desktop table.
    expect(
      screen.getAllByRole("img", { name: "Jorge Iván Peña" }),
    ).toHaveLength(2);
    expect(screen.getAllByText("VN")).toHaveLength(2);
  });
});

describe("Members search and clear filters", () => {
  function table() {
    return within(screen.getByRole("table"));
  }

  it("matches the phone digits and the section of a member", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithI18n(
      <Members rows={ROWS} options={OPTIONS} />,
    );
    const search = screen.getByLabelText(
      i18n.t("dashboard.membersPage.searchLabel"),
    );

    await user.type(search, "5512");
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 1 })),
    ).toBeInTheDocument();
    expect(table().getByText("Jorge Iván Peña")).toBeInTheDocument();
    expect(table().queryByText("Valeria Núñez")).toBeNull();

    await user.clear(search);
    await user.type(search, "Guard");
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 1 })),
    ).toBeInTheDocument();
    expect(table().getByText("Valeria Núñez")).toBeInTheDocument();
    expect(table().queryByText("Jorge Iván Peña")).toBeNull();
    unmount();
  });

  it("shows clear filters only while a filter is active and resets it", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    const clearName = i18n.t("dashboard.membersPage.clearFilters");

    expect(screen.queryByRole("button", { name: clearName })).toBeNull();

    const search = screen.getByLabelText(
      i18n.t("dashboard.membersPage.searchLabel"),
    );
    await user.type(search, "Jorge");
    expect(screen.getByRole("button", { name: clearName })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: clearName }));
    expect(search).toHaveValue("");
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 2 })),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: clearName })).toBeNull();

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.membersPage.filters.group"),
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Color Guard" }),
    );
    expect(screen.getByRole("button", { name: clearName })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: clearName }));
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.count", { count: 2 })),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: clearName })).toBeNull();
  });

  it("distinguishes an empty band from no matches for the filter", async () => {
    const user = userEvent.setup();
    const empty = renderWithI18n(<Members rows={[]} options={OPTIONS} />);

    expect(
      screen.getByText(i18n.t("dashboard.membersPage.emptyAll")),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(i18n.t("dashboard.membersPage.empty")),
    ).toBeNull();
    empty.unmount();

    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    await user.type(
      screen.getByLabelText(i18n.t("dashboard.membersPage.searchLabel")),
      "zzz",
    );
    expect(
      screen.getByText(i18n.t("dashboard.membersPage.empty")),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(i18n.t("dashboard.membersPage.emptyAll")),
    ).toBeNull();
  });
});

describe("Members create panel", () => {
  it("declares the two multi-value sections so the action reads what the form shows", async () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();

    await addChoice(panel, i18n.t("dashboard.forms.member.played"), "flauta");
    await addChoice(panel, i18n.t("dashboard.forms.tags"), "Nuevo");

    // Without the markers `member-action` keeps the member's stored values, and a new member has
    // none: the tags and instruments of the form were silently dropped on create.
    expect(
      panel.querySelector<HTMLInputElement>('input[name="playedSection"]')
        ?.value,
    ).toBe("1");
    expect(
      panel.querySelector<HTMLInputElement>('input[name="tagSection"]')?.value,
    ).toBe("1");
    expect(hiddenIds(panel, "playedInstrumentTypeIds")).toEqual([9]);
    expect(hiddenIds(panel, "tagIds")).toEqual([2]);
  });

  it("sends no ids when the user picked nothing", async () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();

    expect(hiddenIds(panel, "playedInstrumentTypeIds")).toEqual([]);
    expect(hiddenIds(panel, "tagIds")).toEqual([]);
    expect(
      panel.querySelector<HTMLInputElement>('input[name="fullName"]')?.value,
    ).toBe("");
  });
});

/** The invite panel, found through the button that opens it. */
async function openInvitePanel(): Promise<HTMLElement> {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", {
      name: i18n.t("dashboard.forms.invite.button"),
    }),
  );

  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.invite.title"),
    );
  if (!heading) throw new Error("the invite panel is not on the page");

  const panel = heading.closest("section");
  if (!panel) throw new Error("the invite panel has no box");

  return panel as HTMLElement;
}

/** Fills the invite form of the panel and submits it. */
async function submitInvite(
  panel: HTMLElement,
  user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
  await user.type(
    within(panel).getByLabelText(i18n.t("dashboard.forms.invite.email")),
    "nuevo@ejemplo.com",
  );
  await user.click(
    within(panel).getByRole("button", {
      name: i18n.t("dashboard.forms.invite.submit"),
    }),
  );
}

/** A promise the test settles by hand, to hold a Server Action in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });

  return { promise, resolve };
}

describe("Members invite panel", () => {
  it("hides the invite button for an account that cannot invite", () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);

    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.forms.invite.button"),
      }),
    ).toBeNull();
  });

  it("submits only the email and offers no section control", async () => {
    const user = userEvent.setup();
    inviteAction.mockResolvedValue({
      status: "success",
      inviteeMail: "nuevo@ejemplo.com",
      token: "tok-email-only",
    });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();

    expect(
      within(panel).queryByRole("combobox", {
        name: i18n.t("dashboard.forms.member.group"),
      }),
    ).toBeNull();

    await user.type(
      within(panel).getByLabelText(i18n.t("dashboard.forms.invite.email")),
      "nuevo@ejemplo.com",
    );
    await user.click(
      within(panel).getByRole("button", {
        name: i18n.t("dashboard.forms.invite.submit"),
      }),
    );
    await waitFor(() => expect(inviteAction).toHaveBeenCalledTimes(1));

    const formData = inviteAction.mock.calls[0][1];
    expect([...formData.keys()]).toEqual(["email"]);
    expect(formData.get("email")).toBe("nuevo@ejemplo.com");
    expect(formData.get("groupId")).toBeNull();
  });

  it("copies the registration link of the invitation that was created", async () => {
    const user = userEvent.setup();
    const token = "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b";
    inviteAction.mockResolvedValue({
      status: "success",
      inviteeMail: "nuevo@ejemplo.com",
      token,
    });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();
    await submitInvite(panel, user);

    // The helpers above call userEvent.setup(), which re-stubs the clipboard: spy after them.
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    await user.click(
      await within(panel).findByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/es/registry?token=${token}`,
    );
  });

  it("shows a fresh form again after closing and reopening a successful invite", async () => {
    const user = userEvent.setup();
    inviteAction.mockResolvedValue({
      status: "success",
      inviteeMail: "nuevo@ejemplo.com",
      token: "tok-1",
    });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();
    await submitInvite(panel, user);
    await within(panel).findByRole("button", {
      name: i18n.t("dashboard.forms.copyLink"),
    });

    // Close the panel with the button that opened it and open it again.
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.invite.button"),
      }),
    );
    const reopened = await openInvitePanel();

    expect(
      within(reopened).getByLabelText(i18n.t("dashboard.forms.invite.email")),
    ).toBeInTheDocument();
    expect(within(reopened).queryByRole("link")).toBeNull();
  });

  it("shows the offline hint under the error so the admin can resend the same email", async () => {
    const user = userEvent.setup();
    inviteAction.mockResolvedValue({ status: "error", code: "offline" });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();
    await submitInvite(panel, user);

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.offline"),
    );
    expect(
      within(panel).getByText(i18n.t("dashboard.forms.invite.offlineHint")),
    ).toBeInTheDocument();
  });

  it("closes the create panel when the invite panel opens", async () => {
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    await openCreatePanel();

    await openInvitePanel();

    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.forms.member.newTitle"),
      }),
    ).toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.forms.invite.title"),
      }),
    ).toBeInTheDocument();
  });

  it("closes the create panel with Escape and returns focus to its button", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    await openCreatePanel();

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.forms.member.newTitle"),
      }),
    ).toBeNull();
    expect(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.member.new"),
      }),
    ).toHaveFocus();
  });

  it("closes the invite panel with Escape and returns focus to its button", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    await openInvitePanel();

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.forms.invite.title"),
      }),
    ).toBeNull();
    expect(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.invite.button"),
      }),
    ).toHaveFocus();
  });

  it("keeps the invite panel open when Escape arrives while the invitation is in flight", async () => {
    const user = userEvent.setup();
    const pending = deferred<InviteActionState>();
    inviteAction.mockReturnValue(pending.promise);
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();
    await submitInvite(panel, user);

    await within(panel).findByRole("button", {
      name: i18n.t("dashboard.forms.working"),
    });
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.forms.invite.title"),
      }),
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve({
        status: "success",
        inviteeMail: "nuevo@ejemplo.com",
        token: "tok-3",
      });
    });
    expect(
      await within(panel).findByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    ).toBeInTheDocument();
  });

  it("returns to a fresh form with the invite-another button after a success", async () => {
    const user = userEvent.setup();
    inviteAction.mockResolvedValue({
      status: "success",
      inviteeMail: "nuevo@ejemplo.com",
      token: "tok-2",
    });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} canInvite />);
    const panel = await openInvitePanel();
    await submitInvite(panel, user);
    await within(panel).findByRole("button", {
      name: i18n.t("dashboard.forms.copyLink"),
    });

    await user.click(
      within(panel).getByRole("button", {
        name: i18n.t("dashboard.forms.invite.again"),
      }),
    );

    expect(
      within(panel).getByLabelText(i18n.t("dashboard.forms.invite.email")),
    ).toBeInTheDocument();
    expect(within(panel).queryByRole("link")).toBeNull();
  });
});

describe("Members create feedback", () => {
  /** Fills the required fields of the create form and submits it. */
  async function submitCreate(
    panel: HTMLElement,
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.type(
      within(panel).getByLabelText(i18n.t("dashboard.forms.member.name")),
      "Nuevo Miembro",
    );
    await user.click(
      within(panel).getByRole("combobox", {
        name: i18n.t("dashboard.forms.member.group"),
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Maderas" }));
    await user.click(
      within(panel).getByRole("button", {
        name: i18n.t("dashboard.forms.member.create"),
      }),
    );
  }

  it("confirms the create form that saved", async () => {
    const user = userEvent.setup();
    memberAction.mockResolvedValueOnce({ status: "success", scope: "create" });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();
    await submitCreate(panel, user);

    expect(await within(panel).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(memberAction).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("shows a failed save's error inside the create panel", async () => {
    const user = userEvent.setup();
    memberAction.mockResolvedValueOnce({
      status: "error",
      code: "offline",
      scope: "create",
    });
    renderWithI18n(<Members rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();
    await submitCreate(panel, user);

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.offline"),
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
