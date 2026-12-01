import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import MemberDetail from "./MemberDetail";
import type { MemberDetailView, MemberFormOptions } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

vi.mock("./member-action", () => ({
  memberAction: vi.fn(async () => ({ status: "idle" })),
}));

const MEMBER: MemberDetailView = {
  id: 3,
  name: "Jorge Iván Peña",
  phone: "5512345682",
  federated: true,
  group: "Metales",
  tags: ["Federado"],
  playedInstrumentTypes: [],
  holds: { instruments: 0, uniforms: 0 },
  tagRefs: [{ id: 3, label: "Federado" }],
  playedRefs: [],
  held: [],
};

const OPTIONS: MemberFormOptions = {
  groups: [{ id: 1, label: "Metales" }],
  tags: [
    { id: 3, label: "Federado" },
    { id: 2, label: "Nuevo" },
  ],
  playedInstrumentTypes: [],
};

/** The card that carries the member's `update` form, found through its own heading. */
function editCard(): HTMLElement {
  const heading = screen
    .getAllByRole("heading", { level: 2 })
    .find(
      (node) => node.textContent === i18n.t("dashboard.forms.member.editTitle"),
    );
  if (!heading) throw new Error("the member's edit card is not on the page");

  const card = heading.closest("div.rounded-card");
  if (!card) throw new Error("the edit card has no card box");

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

describe("MemberDetail read mode", () => {
  it("hides the fields and every tag until the card is edited", () => {
    const { container } = renderWithI18n(
      <MemberDetail member={MEMBER} options={OPTIONS} />,
    );
    const card = editCard();

    expect(card.querySelector('input[name="fullName"]')).toBeNull();
    expect(container.querySelector('input[name="tagIds"]')).toBeNull();
    expect(within(card).queryByText(i18n.t("dashboard.forms.tags"))).toBeNull();
  });
});

describe("MemberDetail tags", () => {
  it("keeps the attached tag as a chip, the section marker, and only the free catalog tags", async () => {
    const user = userEvent.setup();
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    expect(chipIds(card)).toEqual([3]);
    expect(
      card.querySelector<HTMLInputElement>('input[name="tagSection"]')?.value,
    ).toBe("1");

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "Nuevo" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Federado" })).toBeNull();

    await user.click(screen.getByRole("option", { name: "Nuevo" }));
    expect(chipIds(card)).toEqual([3, 2]);

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.removeTagLabel", { name: "Federado" }),
      }),
    );
    expect(chipIds(card)).toEqual([2]);

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );
    expect(within(card).queryByRole("button", { name: /Quitar/ })).toBeNull();
  });
});
