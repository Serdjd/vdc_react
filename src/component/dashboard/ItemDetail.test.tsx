import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import ItemDetail from "./ItemDetail";
import type { ItemActionState } from "./item-action";
import type { ItemDetailView, ItemFormOptions } from "./view";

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
  holderId: null,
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
  return cardWithTitle(i18n.t("dashboard.forms.item.editTitle"));
}

/** The assignment card, found through its own heading. */
function assignCard(): HTMLElement {
  return cardWithTitle(i18n.t("dashboard.forms.item.assignTitle"));
}

/** Any detail card, found through the heading it paints. */
function cardWithTitle(title: string): HTMLElement {
  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find((node) => node.textContent === title);
  if (!heading) throw new Error(`the ${title} card is not on the page`);

  const card = heading.closest("div.rounded-card");
  if (!card) throw new Error(`the ${title} card has no card box`);

  return card as HTMLElement;
}

/** A promise the test settles by hand, to hold a Server Action in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });

  return { promise, resolve };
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

beforeEach(() => {
  vi.clearAllMocks();
  itemAction.mockImplementation(async () => ({ status: "idle" }));
});

describe("ItemDetail read mode", () => {
  it("hides the fields and tag controls until the card is edited", () => {
    const { container } = renderWithI18n(
      <ItemDetail detail={DETAIL} options={OPTIONS} />,
    );
    const card = editCard();

    expect(card.querySelector('input[name="name"]')).toBeNull();
    expect(card.querySelector('input[name="tagIds"]')).toBeNull();
    expect(container.querySelector('input[name="tagIds"]')).toBeNull();
    expect(within(card).queryByRole("button", { name: /Quitar/ })).toBeNull();
    expect(
      within(card).queryByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    ).toBeNull();
  });

  it("paints the item's tags in the read-only description list", () => {
    const { container } = renderWithI18n(
      <ItemDetail detail={DETAIL} options={OPTIONS} />,
    );
    const card = editCard();

    expect(
      within(card).getByText(i18n.t("dashboard.detail.fields.tags")),
    ).toBeInTheDocument();
    expect(within(card).getByText("Donado")).toBeInTheDocument();
    expect(container.querySelector('input[name="tagIds"]')).toBeNull();
    expect(within(card).queryByRole("button", { name: /Quitar/ })).toBeNull();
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

describe("ItemDetail save feedback", () => {
  it("confirms the edit card that saved and no sibling card", async () => {
    const user = userEvent.setup();
    itemAction.mockResolvedValueOnce({ status: "success", scope: "update" });
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.item.edit"),
      }),
    );

    expect(await within(card).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(within(assignCard()).queryByRole("status")).toBeNull();
    expect(
      within(
        cardWithTitle(i18n.t("dashboard.forms.item.statusTitle")),
      ).queryByRole("status"),
    ).toBeNull();
    expect(
      within(
        cardWithTitle(i18n.t("dashboard.forms.item.locationTitle")),
      ).queryByRole("status"),
    ).toBeNull();
  });

  it("shows the error only in the card that failed", async () => {
    const user = userEvent.setup();
    itemAction.mockResolvedValueOnce({
      status: "error",
      code: "invalid",
      detail: "no vale",
      scope: "status",
    });
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const status = cardWithTitle(i18n.t("dashboard.forms.item.statusTitle"));

    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.item.changeStatus"),
      }),
    );

    const alert = await within(status).findByRole("alert");
    expect(alert).toHaveTextContent(i18n.t("dashboard.forms.errors.invalid"));
    expect(within(editCard()).queryByRole("alert")).toBeNull();
    expect(within(assignCard()).queryByRole("alert")).toBeNull();
    expect(
      within(
        cardWithTitle(i18n.t("dashboard.forms.item.locationTitle")),
      ).queryByRole("alert"),
    ).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("clears the previous line when another form is submitted", async () => {
    const user = userEvent.setup();
    itemAction.mockResolvedValueOnce({ status: "success", scope: "update" });
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);
    const edit = editCard();

    await user.click(
      within(edit).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(edit).getByRole("button", {
        name: i18n.t("dashboard.forms.item.edit"),
      }),
    );
    await within(edit).findByRole("status");

    const pending = deferred<ItemActionState>();
    itemAction.mockReturnValueOnce(pending.promise);
    const status = cardWithTitle(i18n.t("dashboard.forms.item.statusTitle"));
    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.item.changeStatus"),
      }),
    );
    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(2));

    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      pending.resolve({ status: "error", code: "offline", scope: "status" });
    });

    expect(await within(status).findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.offline"),
    );
  });
});

describe("ItemDetail edit options", () => {
  const INACTIVE_OPTIONS: ItemFormOptions = {
    categories: [
      { id: 1, label: "Chaqueta", type: "UNIFORM", inactive: true },
      { id: 9, label: "Pantalón", type: "UNIFORM", inactive: true },
      { id: 11, label: "Camisa", type: "UNIFORM" },
      { id: 10, label: "Clarinete", type: "INSTRUMENT" },
    ],
    statuses: [
      { id: 4, label: "Disponible", inactive: true },
      { id: 6, label: "Roto", inactive: true },
      { id: 12, label: "Limpio" },
    ],
    locations: [
      { id: 2, label: "Bodega uniformes", inactive: true },
      { id: 13, label: "Sótano", inactive: true },
      { id: 14, label: "Vestuario" },
    ],
    members: [{ id: 7, label: "Ada Lovelace" }],
    tags: [
      { id: 5, label: "Donado", inactive: true },
      { id: 15, label: "Viejo", inactive: true },
      { id: 16, label: "Nuevo" },
    ],
  };

  it("offers only active entries plus the attached ones in the edit form", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={INACTIVE_OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.category"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "Chaqueta · Inactiva" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Pantalón/ })).toBeNull();
    expect(screen.getByRole("option", { name: "Camisa" })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.location"),
      }),
    );
    expect(
      await screen.findByRole("option", {
        name: "Bodega uniformes · Inactiva",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Sótano/ })).toBeNull();
    expect(
      screen.getByRole("option", { name: "Vestuario" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "Nuevo" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Viejo/ })).toBeNull();
    expect(within(card).getByText("Donado · Inactiva")).toBeInTheDocument();
  });

  it("offers only active statuses plus the attached one in the status card", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={INACTIVE_OPTIONS} />);
    const status = cardWithTitle(i18n.t("dashboard.forms.item.statusTitle"));

    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(status).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.status"),
      }),
    );

    expect(
      await screen.findByRole("option", { name: "Disponible · Inactiva" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Roto/ })).toBeNull();
    expect(screen.getByRole("option", { name: "Limpio" })).toBeInTheDocument();
  });
});

describe("ItemDetail return confirmation", () => {
  const HELD: ItemDetailView = {
    ...DETAIL,
    holder: "Ada Lovelace",
    holderId: 7,
  };

  it("returns the item with the id the backend exposed, without matching names", async () => {
    const user = userEvent.setup();
    const renamed: ItemDetailView = {
      ...DETAIL,
      holder: "Ada L.",
      holderId: 7,
    };
    renderWithI18n(<ItemDetail detail={renamed} options={OPTIONS} />);
    const card = cardWithTitle(i18n.t("dashboard.forms.item.returnTitle"));

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.item.returnAction"),
      }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: i18n.t("dashboard.forms.item.returnConfirm.confirm"),
      }),
    );

    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(1));
    const [, formData] = itemAction.mock.calls[0];
    expect(formData.get("operation")).toBe("return");
    expect(formData.get("personId")).toBe("7");
  });

  it("explains a held item with no holder id instead of offering a broken return", () => {
    renderWithI18n(
      <ItemDetail
        detail={{ ...DETAIL, holder: "Ada Lovelace", holderId: null }}
        options={OPTIONS}
      />,
    );
    const card = cardWithTitle(i18n.t("dashboard.forms.item.returnTitle"));

    expect(
      within(card).getByText(
        i18n.t("dashboard.forms.item.holderUnknown", { name: "Ada Lovelace" }),
      ),
    ).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", {
        name: i18n.t("dashboard.forms.item.returnAction"),
      }),
    ).toBeNull();
  });

  it("asks before returning the item and submits only on confirm", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={HELD} options={OPTIONS} />);
    const card = cardWithTitle(i18n.t("dashboard.forms.item.returnTitle"));

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.item.returnAction"),
      }),
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: i18n.t("dashboard.forms.item.returnConfirm.title"),
      }),
    ).toBeInTheDocument();
    expect(itemAction).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(itemAction).not.toHaveBeenCalled();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.item.returnAction"),
      }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: i18n.t("dashboard.forms.item.returnConfirm.confirm"),
      }),
    );

    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(1));
    const [, formData] = itemAction.mock.calls[0];
    expect(formData.get("operation")).toBe("return");
    expect(formData.get("id")).toBe("16");
    expect(formData.get("personId")).toBe("7");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("submits edit, assign, status and location without a dialog", async () => {
    const user = userEvent.setup();
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);

    const edit = editCard();
    await user.click(
      within(edit).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(edit).getByRole("button", {
        name: i18n.t("dashboard.forms.item.edit"),
      }),
    );
    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();

    const assign = assignCard();
    await user.click(
      within(assign).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(assign).getByRole("combobox", {
        name: i18n.t("dashboard.forms.item.member"),
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ada Lovelace" }),
    );
    await user.click(
      within(assign).getByRole("button", {
        name: i18n.t("dashboard.forms.item.assign"),
      }),
    );
    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("dialog")).toBeNull();

    const status = cardWithTitle(i18n.t("dashboard.forms.item.statusTitle"));
    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(status).getByRole("button", {
        name: i18n.t("dashboard.forms.item.changeStatus"),
      }),
    );
    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole("dialog")).toBeNull();

    const location = cardWithTitle(
      i18n.t("dashboard.forms.item.locationTitle"),
    );
    await user.click(
      within(location).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(location).getByRole("button", {
        name: i18n.t("dashboard.forms.item.changeLocation"),
      }),
    );
    await waitFor(() => expect(itemAction).toHaveBeenCalledTimes(4));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("ItemDetail back link", () => {
  it("uses the shared back link to the inventory list", () => {
    renderWithI18n(<ItemDetail detail={DETAIL} options={OPTIONS} />);

    const back = screen.getByRole("link", {
      name: new RegExp(i18n.t("dashboard.detail.back") as string),
    });

    expect(back).toHaveAttribute("href", "/es/dashboard/inventory");
    expect(back).toHaveTextContent(`← ${i18n.t("dashboard.detail.back")}`);
  });
});
