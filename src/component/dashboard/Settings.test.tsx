import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import type { CatalogActionState } from "./action";
import Settings from "./Settings";
import type { SettingsView } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

const catalogAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: CatalogActionState,
      _formData: FormData,
    ): Promise<CatalogActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./action", () => ({ catalogAction }));

const VIEW: SettingsView = {
  entryCatalogs: [
    {
      id: "locations",
      entries: [
        { id: 1, name: "Depósito", active: true, protected: true },
        { id: 2, name: "Aula 3", active: false, protected: false },
      ],
      available: true,
      includesInactive: true,
    },
    { id: "statuses", entries: [], available: false, includesInactive: false },
    { id: "tags", entries: [], available: false, includesInactive: false },
    {
      id: "playedInstrumentTypes",
      entries: [],
      available: false,
      includesInactive: false,
    },
  ],
  categories: [
    {
      id: 10,
      code: "CAT-VIENTO-MADERA-DULCE",
      name: "Viento madera",
      type: "INSTRUMENT",
      active: true,
    },
  ],
  categoriesAvailable: true,
  categoriesIncludeInactive: true,
  groups: [
    {
      id: 20,
      name: "Banda",
      active: true,
      leader: "Ada",
      leaderPersonId: 7,
    },
  ],
  groupsAvailable: true,
  groupsIncludeInactive: true,
  leaderCandidates: [],
  users: [
    {
      id: 1,
      name: "Ada López",
      email: "ada@ejemplo.com",
      role: "ADMIN",
      active: true,
    },
  ],
};

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  vi.clearAllMocks();
  catalogAction.mockImplementation(async () => ({ status: "idle" }));
});

/** The card of one catalog, found through its own heading. */
function catalogCard(title: string): HTMLElement {
  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find((node) => node.textContent === title);
  if (!heading) throw new Error(`the ${title} card is not on the page`);

  const card = heading.closest("section");
  if (!card) throw new Error(`the ${title} card has no box`);

  return card as HTMLElement;
}

/** One row of a catalog, found through the name it paints. */
function rowOf(name: string): HTMLElement {
  const row = screen.getByText(name).closest("li");
  if (!row) throw new Error(`the row ${name} has no item`);

  return row as HTMLElement;
}

const LOCATIONS_TITLE = () =>
  i18n.t("dashboard.settings.catalogs.locations.title");
const CATEGORIES_TITLE = () =>
  i18n.t("dashboard.settings.catalogs.categories.title");
const GROUPS_TITLE = () => i18n.t("dashboard.settings.catalogs.groups.title");

/** A promise the test settles by hand, to hold a Server Action in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });

  return { promise, resolve };
}

describe("Settings", () => {
  it("paints the six catalogs without a single native select", () => {
    const { container } = renderWithI18n(
      <Settings view={VIEW} canAdmin={false} />,
    );

    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(container.querySelector("select")).toBeNull();
    expect(container.querySelectorAll("ul li")).toHaveLength(4);
  });

  it("opens the category type as our own list, with both families", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    await user.click(screen.getByRole("combobox"));

    const list = screen.getByRole("listbox");
    expect(list).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("keeps the rename fields hidden until the row is edited, and hides them on cancel", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    const renameLabel = i18n.t("dashboard.settings.rename");
    const cancelLabel = i18n.t("dashboard.forms.cancel");
    const stored = VIEW.entryCatalogs[0].entries[0].name;

    expect(screen.queryByDisplayValue(stored)).toBeNull();
    // Every active row offers the disclosure; the inactive one only offers reactivation.
    const triggers = screen.getAllByRole("button", { name: renameLabel });
    expect(triggers).toHaveLength(3);
    expect(triggers[0]).toHaveAttribute("aria-expanded", "false");

    await user.click(triggers[0]);
    expect(screen.getByDisplayValue(stored)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: i18n.t("dashboard.settings.save") }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: cancelLabel }));
    expect(screen.queryByDisplayValue(stored)).toBeNull();
  });

  it("refuses a category without a type before the action sees it", () => {
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    const type = document.querySelector<HTMLInputElement>("input[name='type']");
    const form = type?.closest("form");
    if (!form) throw new Error("the category add form disappeared");

    fireEvent.submit(form);

    expect(vi.mocked(catalogAction)).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});

describe("Settings save feedback", () => {
  it("confirms the add form that saved and no sibling card", async () => {
    const user = userEvent.setup();
    catalogAction.mockResolvedValueOnce({
      status: "success",
      scope: "create:locations:-",
    });
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);
    const locations = catalogCard(LOCATIONS_TITLE());
    const categories = catalogCard(CATEGORIES_TITLE());

    await user.type(
      within(locations).getByPlaceholderText(
        i18n.t("dashboard.settings.addPlaceholder"),
      ),
      "Aula 4",
    );
    await user.click(
      within(locations).getByRole("button", {
        name: i18n.t("dashboard.settings.add"),
      }),
    );

    expect(await within(locations).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(within(categories).queryByRole("status")).toBeNull();
    const [, formData] = catalogAction.mock.calls[0];
    expect(formData.get("operation")).toBe("create");
    expect(formData.get("catalog")).toBe("locations");
  });

  it("shows the error only in the row and form that failed", async () => {
    const user = userEvent.setup();
    catalogAction.mockResolvedValueOnce({
      status: "error",
      code: "invalid",
      detail: "el nombre no vale",
      scope: "rename:locations:1",
    });
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);
    const first = rowOf("Depósito");
    const second = rowOf("Aula 3");

    await user.click(
      within(first).getByRole("button", {
        name: i18n.t("dashboard.settings.rename"),
      }),
    );
    await user.click(
      within(first).getByRole("button", {
        name: i18n.t("dashboard.settings.save"),
      }),
    );

    const alert = await within(first).findByRole("alert");
    expect(alert).toHaveTextContent(
      i18n.t("dashboard.settings.errors.invalid"),
    );
    expect(within(second).queryByRole("alert")).toBeNull();
    expect(
      within(catalogCard(CATEGORIES_TITLE())).queryByRole("alert"),
    ).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("clears the previous line when another form is submitted", async () => {
    const user = userEvent.setup();
    catalogAction.mockResolvedValueOnce({
      status: "success",
      scope: "create:locations:-",
    });
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);
    const locations = catalogCard(LOCATIONS_TITLE());

    await user.type(
      within(locations).getByPlaceholderText(
        i18n.t("dashboard.settings.addPlaceholder"),
      ),
      "Aula 4",
    );
    await user.click(
      within(locations).getByRole("button", {
        name: i18n.t("dashboard.settings.add"),
      }),
    );
    await within(locations).findByRole("status");

    const pending = deferred<CatalogActionState>();
    catalogAction.mockReturnValueOnce(pending.promise);
    await user.click(
      within(rowOf("Aula 3")).getByRole("button", {
        name: i18n.t("dashboard.settings.reactivate"),
      }),
    );
    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(2));

    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      pending.resolve({ status: "success", scope: "reactivate:locations:2" });
    });

    expect(
      await within(rowOf("Aula 3")).findByRole("status"),
    ).toHaveTextContent(i18n.t("dashboard.forms.saved"));
  });
});

describe("Settings destructive confirmations", () => {
  it("asks before deactivating a section and submits only on confirm", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    await user.click(
      within(rowOf("Banda")).getByRole("button", {
        name: i18n.t("dashboard.settings.deactivate"),
      }),
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: i18n.t("dashboard.settings.deactivateConfirm.title", {
          name: "Banda",
        }),
      }),
    ).toBeInTheDocument();
    expect(catalogAction).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(catalogAction).not.toHaveBeenCalled();

    await user.click(
      within(rowOf("Banda")).getByRole("button", {
        name: i18n.t("dashboard.settings.deactivate"),
      }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: i18n.t("dashboard.settings.deactivateConfirm.confirm"),
      }),
    );

    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(1));
    const [, formData] = catalogAction.mock.calls[0];
    expect(formData.get("operation")).toBe("deactivate");
    expect(formData.get("catalog")).toBe("groups");
    expect(formData.get("id")).toBe("20");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks before deactivating a category and submits only on confirm", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    await user.click(
      within(rowOf("Viento madera")).getByRole("button", {
        name: i18n.t("dashboard.settings.deactivate"),
      }),
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: i18n.t("dashboard.settings.deactivateConfirm.title", {
          name: "Viento madera",
        }),
      }),
    ).toBeInTheDocument();
    expect(catalogAction).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("button", {
        name: i18n.t("dashboard.settings.deactivateConfirm.confirm"),
      }),
    );

    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(1));
    const [, formData] = catalogAction.mock.calls[0];
    expect(formData.get("operation")).toBe("deactivate");
    expect(formData.get("catalog")).toBe("categories");
    expect(formData.get("id")).toBe("10");
  });

  it("keeps reactivate, rename and create immediate", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} canAdmin={false} />);

    await user.click(
      within(rowOf("Aula 3")).getByRole("button", {
        name: i18n.t("dashboard.settings.reactivate"),
      }),
    );
    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();

    const first = rowOf("Depósito");
    await user.click(
      within(first).getByRole("button", {
        name: i18n.t("dashboard.settings.rename"),
      }),
    );
    await user.click(
      within(first).getByRole("button", {
        name: i18n.t("dashboard.settings.save"),
      }),
    );
    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("dialog")).toBeNull();

    const groups = catalogCard(GROUPS_TITLE());
    await user.type(
      within(groups).getByPlaceholderText(
        i18n.t("dashboard.settings.addPlaceholder"),
      ),
      "Percusión",
    );
    await user.click(
      within(groups).getByRole("button", {
        name: i18n.t("dashboard.settings.add"),
      }),
    );
    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const ADMIN_VIEW: SettingsView = {
  ...VIEW,
  groups: [
    {
      id: 20,
      name: "Banda",
      active: true,
      leader: "Ada",
      leaderPersonId: 7,
    },
    {
      id: 21,
      name: "Percusión",
      active: true,
      leader: null,
      leaderPersonId: null,
    },
    {
      id: 22,
      name: "Cuerdas",
      active: true,
      leader: null,
      leaderPersonId: null,
    },
  ],
  leaderCandidates: [
    { id: 9, label: "Marta Ruiz", groupId: 21 },
    { id: 10, label: "Luis Vera", groupId: 21 },
    { id: 11, label: "Otra Sección", groupId: 99 },
  ],
  users: [
    {
      id: 1,
      name: "Ada López",
      email: "ada@ejemplo.com",
      role: "ADMIN",
      active: true,
    },
    {
      id: 2,
      name: "Beto Ruiz",
      email: "beto@ejemplo.com",
      role: "GROUP_LEADER",
      active: false,
    },
    {
      id: 3,
      name: "Carla Sanz",
      email: "carla@ejemplo.com",
      role: "MUSICIAN",
      active: true,
    },
  ],
};

describe("Settings section leaders", () => {
  it("lets an admin appoint a leader from their own section's eligible candidates", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);
    const row = rowOf("Percusión");

    await user.click(
      within(row).getByRole("combobox", {
        name: i18n.t("dashboard.settings.leaderLabel"),
      }),
    );
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Marta Ruiz", "Luis Vera"]);

    await user.click(screen.getByRole("option", { name: "Marta Ruiz" }));
    await user.click(
      within(row).getByRole("button", {
        name: i18n.t("dashboard.settings.appointLeader"),
      }),
    );

    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(1));
    const [, formData] = catalogAction.mock.calls[0];
    expect(formData.get("operation")).toBe("appointLeader");
    expect(formData.get("catalog")).toBe("groups");
    expect(formData.get("id")).toBe("21");
    expect(formData.get("personId")).toBe("9");
    expect(formData.get("lng")).toBe("es");
  });

  it("refuses to appoint without picking a candidate", () => {
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);
    const row = rowOf("Percusión");
    const form = within(row)
      .getByRole("button", { name: i18n.t("dashboard.settings.appointLeader") })
      .closest("form");
    if (!form) throw new Error("the appoint form disappeared");

    fireEvent.submit(form);

    expect(catalogAction).not.toHaveBeenCalled();
    expect(within(row).getByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.settings.leaderRequired"),
    );
  });

  it("posts removeLeader for a section that already has one", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);

    await user.click(
      within(rowOf("Banda")).getByRole("button", {
        name: i18n.t("dashboard.settings.removeLeader"),
      }),
    );

    await waitFor(() => expect(catalogAction).toHaveBeenCalledTimes(1));
    const [, formData] = catalogAction.mock.calls[0];
    expect(formData.get("operation")).toBe("removeLeader");
    expect(formData.get("catalog")).toBe("groups");
    expect(formData.get("id")).toBe("20");
  });

  it("scopes leader feedback to the section that submitted", async () => {
    const user = userEvent.setup();
    catalogAction.mockResolvedValueOnce({
      status: "success",
      scope: "removeLeader:groups:20",
    });
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);

    await user.click(
      within(rowOf("Banda")).getByRole("button", {
        name: i18n.t("dashboard.settings.removeLeader"),
      }),
    );

    expect(await within(rowOf("Banda")).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(within(rowOf("Percusión")).queryByRole("status")).toBeNull();
  });

  it("shows a leader error with the backend detail only in that section", async () => {
    const user = userEvent.setup();
    catalogAction.mockResolvedValueOnce({
      status: "error",
      code: "invalid",
      detail: "Inactive groups cannot have a leader",
      scope: "appointLeader:groups:21",
    });
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);
    const row = rowOf("Percusión");

    await user.click(
      within(row).getByRole("combobox", {
        name: i18n.t("dashboard.settings.leaderLabel"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Luis Vera" }));
    await user.click(
      within(row).getByRole("button", {
        name: i18n.t("dashboard.settings.appointLeader"),
      }),
    );

    const alert = await within(row).findByRole("alert");
    expect(alert).toHaveTextContent(
      i18n.t("dashboard.settings.errors.invalid"),
    );
    expect(alert).toHaveTextContent("Inactive groups cannot have a leader");
    expect(within(rowOf("Banda")).queryByRole("alert")).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("notes a section with no eligible candidates instead of offering the form", () => {
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);
    const row = rowOf("Cuerdas");

    expect(
      within(row).getByText(i18n.t("dashboard.settings.noLeaderCandidates")),
    ).toBeInTheDocument();
    expect(within(row).queryByRole("combobox")).toBeNull();
    expect(
      within(row).queryByRole("button", {
        name: i18n.t("dashboard.settings.appointLeader"),
      }),
    ).toBeNull();
  });

  it("says the candidates could not be read instead of claiming the section has none", () => {
    renderWithI18n(
      <Settings view={{ ...ADMIN_VIEW, leaderCandidates: null }} canAdmin />,
    );
    const row = rowOf("Percusión");

    expect(
      within(row).getByText(
        i18n.t("dashboard.settings.noLeaderCandidatesUnavailable"),
      ),
    ).toBeInTheDocument();
    expect(
      within(row).queryByText(i18n.t("dashboard.settings.noLeaderCandidates")),
    ).toBeNull();
    expect(within(row).queryByRole("combobox")).toBeNull();
  });

  it("keeps the leader read-only and offers no leader controls to non-admins", () => {
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin={false} />);

    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.settings.appointLeader"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.settings.removeLeader"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("combobox", {
        name: i18n.t("dashboard.settings.leaderLabel"),
      }),
    ).toBeNull();
    expect(
      within(rowOf("Banda")).getByText(
        new RegExp(i18n.t("dashboard.settings.leader") as string),
      ),
    ).toBeInTheDocument();
  });
});

describe("Settings accounts", () => {
  it("lists every account with its role and active state to an admin", () => {
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin />);
    const card = catalogCard(i18n.t("dashboard.settings.accounts.title"));

    const rows = within(card).getAllByRole("listitem");
    expect(rows).toHaveLength(3);

    const ada = within(rows[0]);
    expect(ada.getByText("Ada López")).toBeInTheDocument();
    expect(ada.getByText("ada@ejemplo.com")).toBeInTheDocument();
    expect(
      ada.getByText(i18n.t("dashboard.settings.roles.ADMIN")),
    ).toBeInTheDocument();
    expect(
      ada.getByText(i18n.t("dashboard.settings.active")),
    ).toBeInTheDocument();

    const beto = within(rows[1]);
    expect(beto.getByText("Beto Ruiz")).toBeInTheDocument();
    expect(beto.getByText("beto@ejemplo.com")).toBeInTheDocument();
    expect(
      beto.getByText(i18n.t("dashboard.settings.roles.GROUP_LEADER")),
    ).toBeInTheDocument();
    expect(
      beto.getByText(i18n.t("dashboard.settings.inactive")),
    ).toBeInTheDocument();

    const carla = within(rows[2]);
    expect(carla.getByText("Carla Sanz")).toBeInTheDocument();
    expect(carla.getByText("carla@ejemplo.com")).toBeInTheDocument();
    expect(
      carla.getByText(i18n.t("dashboard.settings.roles.MUSICIAN")),
    ).toBeInTheDocument();
    expect(
      carla.getByText(i18n.t("dashboard.settings.active")),
    ).toBeInTheDocument();
  });

  it("shows an unavailable message when the accounts read failed", () => {
    renderWithI18n(<Settings view={{ ...ADMIN_VIEW, users: null }} canAdmin />);
    const card = catalogCard(i18n.t("dashboard.settings.accounts.title"));

    expect(
      within(card).getByText(i18n.t("dashboard.settings.accounts.unavailable")),
    ).toBeInTheDocument();
    expect(within(card).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("shows the empty state when there are no accounts", () => {
    renderWithI18n(<Settings view={{ ...ADMIN_VIEW, users: [] }} canAdmin />);
    const card = catalogCard(i18n.t("dashboard.settings.accounts.title"));

    expect(
      within(card).getByText(i18n.t("dashboard.settings.accounts.empty")),
    ).toBeInTheDocument();
  });

  it("hides the accounts card from non-admins even when users were read", () => {
    renderWithI18n(<Settings view={ADMIN_VIEW} canAdmin={false} />);

    expect(
      screen.queryByRole("heading", {
        name: i18n.t("dashboard.settings.accounts.title"),
      }),
    ).toBeNull();
    expect(screen.queryByText("ada@ejemplo.com")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
  });
});
