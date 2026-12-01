import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import { catalogAction } from "./action";
import Settings from "./Settings";
import type { SettingsView } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

vi.mock("./action", () => ({
  catalogAction: vi.fn(async () => ({ status: "idle" })),
}));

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
});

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
