import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import ItemDetail from "./ItemDetail";
import type { ItemDetailView, ItemFormOptions } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

vi.mock("./item-action", () => ({
  itemAction: vi.fn(async () => ({ status: "idle" })),
}));

const DETAIL: ItemDetailView = {
  id: 16,
  code: "UNI-CHA-16",
  name: "Chaqueta azul",
  type: "uniform",
  category: "Chaqueta",
  status: "Disponible",
  location: "Bodega uniformes",
  brand: null,
  size: "L",
  tags: ["Donado"],
  tagIds: [5],
  holder: null,
  holderSince: null,
  history: [],
  categoryRef: { id: 1, label: "Chaqueta" },
  statusRef: { id: 4, label: "Disponible" },
  locationRef: { id: 2, label: "Bodega uniformes" },
  tagRefs: [{ id: 5, label: "Donado" }],
};

const OPTIONS: ItemFormOptions = {
  categories: [{ id: 1, label: "Chaqueta", type: "UNIFORM" }],
  locations: [{ id: 2, label: "Bodega uniformes" }],
  statuses: [{ id: 4, label: "Disponible" }],
  members: [{ id: 7, label: "Ada Lovelace" }],
  tags: [
    { id: 1, label: "En reparación" },
    { id: 5, label: "Donado" },
  ],
};

/** The card that carries the `update` form, found through its own heading. */
function editCard(): HTMLElement {
  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.item.editTitle"),
    );
  if (!heading) throw new Error("the item's edit card is not on the page");

  const card = heading.closest("div.rounded-card");
  if (!card) throw new Error("the edit card has no card box");

  return card as HTMLElement;
}

/** The assignment card, found through its own heading. */
function assignCard(): HTMLElement {
  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.item.assignTitle"),
    );
  if (!heading)
    throw new Error("the item's assignment card is not on the page");

  const card = heading.closest("div.rounded-card");
  if (!card) throw new Error("the assignment card has no card box");

  return card as HTMLElement;
}

function chipIds(scope: HTMLElement): number[] {
  return [
    ...scope.querySelectorAll<HTMLInputElement>(
      'input[type="hidden"][name="tagIds"]',
    ),
  ].map((input) => Number(input.value));
}

beforeAll(async () => {
  await i18nReady;
});

describe("ItemDetail read mode", () => {
  it("hides the fields and every tag until the card is edited", () => {
    const { container } = renderWithI18n(
      <ItemDetail detail={DETAIL} options={OPTIONS} />,
    );
    const card = editCard();

    expect(card.querySelector('input[name="name"]')).toBeNull();
    expect(card.querySelector('input[name="tagIds"]')).toBeNull();
    expect(container.querySelector('input[name="tagIds"]')).toBeNull();
    expect(within(card).queryByRole("button", { name: /Quitar/ })).toBeNull();
    expect(within(card).queryByText(i18n.t("dashboard.forms.tags"))).toBeNull();
    expect(card.querySelector('input[name="name"]')).toBeNull();
  });

  it("reveals the fields on Editar and hides them on Cancelar", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    const name = card.querySelector<HTMLInputElement>('input[name="name"]');
    expect(name?.value).toBe("Chaqueta azul");
    expect(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.item.edit"),
      }),
    ).toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );

    expect(card.querySelector('input[name="name"]')).toBeNull();
  });
});

describe("ItemDetail assignment", () => {
  it("offers the member picker only after Editar", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const card = assignCard();

    expect(
      within(card).queryByRole("combobox", {
        name: i18n.t("dashboard.forms.item.member"),
      }),
    ).toBeNull();
    expect(
      within(card).getByText(i18n.t("dashboard.detail.noHolder")),
    ).toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    expect(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.member"),
      }),
    ).toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );
    expect(
      within(card).queryByRole("combobox", {
        name: i18n.t("dashboard.forms.item.member"),
      }),
    ).toBeNull();
  });
});

describe("ItemDetail tags", () => {
  it("shows the attached tag as a removable chip wired to the form", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    expect(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.removeTagLabel", { name: "Donado" }),
      }),
    ).toBeInTheDocument();
    expect(chipIds(card)).toEqual([5]);
    expect(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    ).toBeInTheDocument();
  });

  it("adds a catalog tag and removes another, keeping the rest", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "En reparación" }),
    );
    expect(chipIds(card)).toEqual([5, 1]);

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.removeTagLabel", { name: "Donado" }),
      }),
    );
    expect(chipIds(card)).toEqual([1]);
  });
});

describe("ItemDetail history", () => {
  /** The history card, found through its own heading. */
  function historyCard(): HTMLElement {
    const heading = screen
      .getAllByRole("heading", { level: 2 })
      .find(
        (node) => node.textContent === i18n.t("dashboard.detail.historyTitle"),
      );
    if (!heading) throw new Error("the item's history card is not on the page");

    const card = heading.closest("div.rounded-card");
    if (!card) throw new Error("the history card has no card box");

    return card as HTMLElement;
  }

  const WITH_HISTORY: ItemDetailView = {
    ...DETAIL,
    holder: "Ada Lovelace",
    history: [
      {
        id: 1,
        changedAt: "2026-12-11T10:00:00Z",
        action: "assigned",
        member: "Ada Lovelace",
        location: null,
        status: "ASSIGNED",
        note: null,
      },
      {
        id: 2,
        changedAt: "2026-12-10T10:00:00Z",
        action: "location_changed",
        member: null,
        location: "Bodega principal",
        status: null,
        note: "QA nota",
      },
      {
        id: 3,
        changedAt: "2026-12-09T10:00:00Z",
        action: "assigned_by_someone_else",
        member: null,
        location: null,
        status: null,
        note: null,
      },
    ],
  };

  it("names every known movement in the page's language", () => {
    renderWithI18n(<ItemDetail detail={WITH_HISTORY} options={OPTIONS} />);
    const card = historyCard();

    expect(
      within(card).getByText(
        i18n.t("dashboard.detail.historyActions.assigned"),
      ),
    ).toBeInTheDocument();
    expect(
      within(card).getByText(
        i18n.t("dashboard.detail.historyActions.location_changed"),
      ),
    ).toBeInTheDocument();
    expect(within(card).queryByText("location_changed")).toBeNull();
  });

  it("keeps the raw movement when the page has no copy for it", () => {
    renderWithI18n(<ItemDetail detail={WITH_HISTORY} options={OPTIONS} />);
    const card = historyCard();

    expect(
      within(card).getByText("assigned_by_someone_else"),
    ).toBeInTheDocument();
  });

  it("says so when the item has no movements yet", () => {
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);

    expect(
      within(historyCard()).getByText(i18n.t("dashboard.detail.noHistory")),
    ).toBeInTheDocument();
  });
});
