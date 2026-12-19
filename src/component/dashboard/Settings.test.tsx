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
  groups: [{ id: 20, name: "Banda", active: true, leader: "Ada" }],
  groupsAvailable: true,
  groupsIncludeInactive: true,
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
    const { container } = renderWithI18n(<Settings view={VIEW} />);

    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(container.querySelector("select")).toBeNull();
    expect(container.querySelectorAll("ul li")).toHaveLength(4);
  });

  it("opens the category type as our own list, with both families", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} />);

    await user.click(screen.getByRole("combobox"));

    const list = screen.getByRole("listbox");
    expect(list).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("keeps the rename fields hidden until the row is edited, and hides them on cancel", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Settings view={VIEW} />);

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
    renderWithI18n(<Settings view={VIEW} />);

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
    renderWithI18n(<Settings view={VIEW} />);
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
    renderWithI18n(<Settings view={VIEW} />);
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
    renderWithI18n(<Settings view={VIEW} />);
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
    renderWithI18n(<Settings view={VIEW} />);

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
    renderWithI18n(<Settings view={VIEW} />);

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
    renderWithI18n(<Settings view={VIEW} />);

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
