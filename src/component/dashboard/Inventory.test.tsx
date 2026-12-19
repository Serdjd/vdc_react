import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Inventory from "./Inventory";
import type { ItemActionState } from "./item-action";
import type { InventoryRow, ItemFormOptions } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

const itemAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: ItemActionState,
      _formData: FormData,
    ): Promise<ItemActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./item-action", () => ({ itemAction }));

const ROWS: InventoryRow[] = [
  {
    id: 1,
    code: "INS-CLA-1",
    name: "Clarinete",
    type: "instrument",
    category: "Viento",
    status: "Disponible",
    location: "Bodega principal",
    brand: "Buffet",
    size: null,
    tags: ["Donado"],
    tagIds: [5],
    holder: null,
    holderSince: null,
    holderId: null,
  },
  {
    id: 2,
    code: "UNI-CHA-2",
    name: "Chaqueta azul",
    type: "uniform",
    category: "Chaqueta",
    status: "En préstamo",
    location: "Vestuario",
    brand: null,
    size: "L",
    tags: ["Nuevo"],
    tagIds: [6],
    holder: "Ada Lovelace",
    holderSince: "2026-12-01T10:00:00Z",
    holderId: 7,
  },
  {
    id: 3,
    code: "INS-TRO-3",
    name: "Trombón",
    type: "instrument",
    category: "Metal",
    status: "Disponible",
    location: null,
    brand: "Yamaha",
    size: null,
    tags: [],
    tagIds: [],
    holder: null,
    holderSince: null,
    holderId: null,
  },
];

const OPTIONS: ItemFormOptions = {
  categories: [
    { id: 1, label: "Clarinete", type: "INSTRUMENT" },
    { id: 2, label: "Uniforme viejo", type: "UNIFORM", inactive: true },
  ],
  locations: [{ id: 2, label: "Bodega principal" }],
  statuses: [{ id: 4, label: "Disponible" }],
  members: [{ id: 7, label: "Ada Lovelace" }],
  tags: [
    { id: 11, label: "Donado" },
    { id: 12, label: "Antiguo", inactive: true },
  ],
};

/** The names of the table rows, in the order the list paints them. */
function tableNames(): string[] {
  const table = screen.getByRole("table");

  return [...table.querySelectorAll("tbody tr")].map(
    (row) => row.querySelector("td a")?.firstChild?.textContent ?? "",
  );
}

/** The ids of the hidden `tagIds` fields of a form. */
function hiddenTagIds(scope: HTMLElement): number[] {
  return [
    ...scope.querySelectorAll<HTMLInputElement>(
      'input[type="hidden"][name="tagIds"]',
    ),
  ].map((input) => Number(input.value));
}

async function openCreatePanel(): Promise<HTMLElement> {
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: i18n.t("dashboard.forms.item.new") }),
  );

  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.item.newTitle"),
    );
  if (!heading) throw new Error("the create panel is not on the page");

  const panel = heading.closest("section");
  if (!panel) throw new Error("the create panel has no box");

  return panel as HTMLElement;
}

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  vi.clearAllMocks();
  itemAction.mockImplementation(async () => ({ status: "idle" }));
});

describe("Inventory create panel", () => {
  it("offers only the active tags of the catalog", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();

    await user.click(
      within(panel).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );

    expect(
      await screen.findByRole("option", { name: "Donado" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Antiguo/ })).toBeNull();
  });

  it("posts the repeated tagIds hidden inputs when creating an item with tags", async () => {
    const user = userEvent.setup();
    itemAction.mockResolvedValueOnce({ status: "success", scope: "create" });
    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);
    const panel = await openCreatePanel();

    await user.type(
      within(panel).getByLabelText(i18n.t("dashboard.forms.item.name")),
      "Clarinete nuevo",
    );
    await user.click(
      within(panel).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.category"),
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Clarinete" }));
    await user.click(
      within(panel).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Donado" }));

    expect(hiddenTagIds(panel)).toEqual([11]);

    await user.click(
      within(panel).getByRole("button", {
        name: i18n.t("dashboard.forms.item.create"),
      }),
    );

    expect(await within(panel).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(itemAction).toHaveBeenCalledTimes(1);
    const [, formData] = itemAction.mock.calls[0];
    expect(formData.get("operation")).toBe("create");
    expect(formData.getAll("tagIds")).toEqual(["11"]);
  });
});

describe("Inventory search", () => {
  it("matches category, location and tags of a row", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);
    const search = screen.getByLabelText(
      i18n.t("dashboard.inventory.searchLabel"),
    );

    await user.type(search, "Metal");
    expect(tableNames()).toEqual(["Trombón"]);

    await user.clear(search);
    await user.type(search, "Vestuario");
    expect(tableNames()).toEqual(["Chaqueta azul"]);

    await user.clear(search);
    await user.type(search, "Donado");
    expect(tableNames()).toEqual(["Clarinete"]);
  });
});

describe("Inventory sort", () => {
  it("sorts by name, category and status with a stable tie-break", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);

    expect(tableNames()).toEqual(["Chaqueta azul", "Clarinete", "Trombón"]);

    const sort = () =>
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.inventory.sort.label"),
      });

    await user.click(sort());
    await user.click(
      await screen.findByRole("option", {
        name: i18n.t("dashboard.inventory.sort.nameDesc"),
      }),
    );
    expect(tableNames()).toEqual(["Trombón", "Clarinete", "Chaqueta azul"]);

    await user.click(sort());
    await user.click(
      await screen.findByRole("option", {
        name: i18n.t("dashboard.inventory.sort.categoryAsc"),
      }),
    );
    expect(tableNames()).toEqual(["Chaqueta azul", "Trombón", "Clarinete"]);

    await user.click(sort());
    await user.click(
      await screen.findByRole("option", {
        name: i18n.t("dashboard.inventory.sort.statusAsc"),
      }),
    );
    expect(tableNames()).toEqual(["Clarinete", "Trombón", "Chaqueta azul"]);
  });
});

describe("Inventory clear filters", () => {
  it("shows the button only while a filter is active and resets it", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);
    const clearName = i18n.t("dashboard.inventory.clearFilters");

    expect(screen.queryByRole("button", { name: clearName })).toBeNull();

    const search = screen.getByLabelText(
      i18n.t("dashboard.inventory.searchLabel"),
    );
    await user.type(search, "Trombón");
    expect(screen.getByRole("button", { name: clearName })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: clearName }));
    expect(search).toHaveValue("");
    expect(tableNames()).toHaveLength(3);
    expect(screen.queryByRole("button", { name: clearName })).toBeNull();

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.inventory.filters.status"),
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "En préstamo" }),
    );
    expect(screen.getByRole("button", { name: clearName })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: clearName }));
    expect(tableNames()).toHaveLength(3);

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.inventory.sort.label"),
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: i18n.t("dashboard.inventory.sort.nameDesc"),
      }),
    );
    expect(screen.getByRole("button", { name: clearName })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: clearName }));
    expect(tableNames()).toEqual(["Chaqueta azul", "Clarinete", "Trombón"]);
    expect(screen.queryByRole("button", { name: clearName })).toBeNull();
  });
});

describe("Inventory empty states", () => {
  it("distinguishes an empty inventory from no matches for the filter", async () => {
    const user = userEvent.setup();
    const empty = renderWithI18n(<Inventory rows={[]} options={OPTIONS} />);

    expect(
      screen.getByText(i18n.t("dashboard.inventory.emptyAll")),
    ).toBeInTheDocument();
    expect(screen.queryByText(i18n.t("dashboard.inventory.empty"))).toBeNull();
    empty.unmount();

    renderWithI18n(<Inventory rows={ROWS} options={OPTIONS} />);
    await user.type(
      screen.getByLabelText(i18n.t("dashboard.inventory.searchLabel")),
      "zzz",
    );
    expect(
      screen.getByText(i18n.t("dashboard.inventory.empty")),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(i18n.t("dashboard.inventory.emptyAll")),
    ).toBeNull();
  });
});
