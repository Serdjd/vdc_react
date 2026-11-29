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
