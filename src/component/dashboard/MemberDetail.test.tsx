import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import MemberDetail from "./MemberDetail";
import type { MemberActionState } from "./member-action";
import type { MemberDetailView, MemberFormOptions } from "./view";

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

const MEMBER: MemberDetailView = {
  id: 3,
  name: "Jorge Iván Peña",
  phone: "5512345682",
  photoPath: "/photos/3.jpg",
  federated: true,
  group: "Metales",
  tags: ["Federado"],
  playedInstrumentTypes: [],
  holds: { instruments: 0, uniforms: 0 },
  tagRefs: [{ id: 3, label: "Federado" }],
  playedRefs: [],
  held: [],
  attendance: [
    { year: 2025, convoked: 10, attended: 7 },
    { year: 2026, convoked: 2, attended: 1 },
  ],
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

beforeEach(() => {
  vi.clearAllMocks();
  memberAction.mockImplementation(async () => ({ status: "idle" }));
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

describe("MemberDetail avatar", () => {
  it("paints the member photo through the proxy when there is one", () => {
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);

    expect(
      screen.getByRole("img", { name: "Jorge Iván Peña" }),
    ).toHaveAttribute("src", "/api/members/3/photo");
  });

  it("falls back to the initials when the member has no photo", () => {
    renderWithI18n(
      <MemberDetail
        member={{ ...MEMBER, photoPath: null }}
        options={OPTIONS}
      />,
    );

    expect(screen.getByText("JI")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("MemberDetail edit catalog options", () => {
  const INACTIVE_OPTIONS: MemberFormOptions = {
    groups: [
      { id: 1, label: "Metales", inactive: true },
      { id: 5, label: "Cuerdas", inactive: true },
      { id: 6, label: "Maderas" },
    ],
    tags: [
      { id: 3, label: "Federado", inactive: true },
      { id: 7, label: "Antiguo", inactive: true },
      { id: 8, label: "Nuevo" },
    ],
    playedInstrumentTypes: [
      { id: 4, label: "tuba", inactive: true },
      { id: 9, label: "flauta", inactive: true },
      { id: 10, label: "trombón" },
    ],
  };

  const MEMBER_INACTIVE: MemberDetailView = {
    ...MEMBER,
    playedInstrumentTypes: ["tuba"],
    playedRefs: [{ id: 4, label: "tuba" }],
  };

  it("offers only active entries plus the attached ones in the edit form", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <MemberDetail member={MEMBER_INACTIVE} options={INACTIVE_OPTIONS} />,
    );
    const card = editCard();

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );

    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.member.group"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "Metales · Inactiva" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Cuerdas/ })).toBeNull();
    expect(screen.getByRole("option", { name: "Maderas" })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    expect(within(card).getByText("Federado · Inactiva")).toBeInTheDocument();
    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.tags"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "Nuevo" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Antiguo/ })).toBeNull();
    await user.keyboard("{Escape}");

    expect(within(card).getByText("tuba · Inactiva")).toBeInTheDocument();
    await user.click(
      within(card).getByRole("combobox", {
        name: i18n.t("dashboard.forms.member.played"),
      }),
    );
    expect(
      await screen.findByRole("option", { name: "trombón" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /flauta/ })).toBeNull();
  });
});

describe("MemberDetail edit feedback", () => {
  /** Opens the edit form and submits it unchanged. */
  async function submitEdit(
    card: HTMLElement,
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.edit"),
      }),
    );
    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.member.edit"),
      }),
    );
  }

  it("confirms the saved member in the edit card", async () => {
    const user = userEvent.setup();
    memberAction.mockResolvedValueOnce({ status: "success", scope: "update" });
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);
    const card = editCard();
    await submitEdit(card, user);

    expect(await within(card).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(memberAction).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("shows a failed save's error inside the edit card", async () => {
    const user = userEvent.setup();
    memberAction.mockResolvedValueOnce({
      status: "error",
      code: "invalid",
      detail: "no vale",
      scope: "update",
    });
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);
    const card = editCard();
    await submitEdit(card, user);

    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent(i18n.t("dashboard.forms.errors.invalid"));
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

describe("MemberDetail attendance", () => {
  function statsHeading(): HTMLElement | null {
    return (
      screen
        .queryAllByRole("heading", { level: 2 })
        .find(
          (node) => node.textContent === i18n.t("dashboard.member.statsTitle"),
        ) ?? null
    );
  }

  it("paints the member's attendance card from the profile fixture", () => {
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);

    expect(statsHeading()).not.toBeNull();
    expect(
      screen.getByText(
        i18n.t("dashboard.profile.attendancePercentage", { value: 50 }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        i18n.t("dashboard.profile.rehearsalCount", {
          attended: 1,
          convoked: 2,
        }),
      ),
    ).toBeInTheDocument();

    const bar = screen.getByRole("progressbar", {
      name: i18n.t("dashboard.profile.attendanceLabel"),
    });
    expect(bar).toHaveAttribute("aria-valuenow", "50");
  });

  it("shows the empty copy when the member has no attendance years", () => {
    renderWithI18n(
      <MemberDetail member={{ ...MEMBER, attendance: [] }} options={OPTIONS} />,
    );

    expect(statsHeading()).not.toBeNull();
    expect(
      screen.getByText(i18n.t("dashboard.profile.noAttendance")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("hides the attendance card when the profile read failed", () => {
    renderWithI18n(
      <MemberDetail
        member={{ ...MEMBER, attendance: null }}
        options={OPTIONS}
      />,
    );

    expect(statsHeading()).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "Jorge Iván Peña" }),
    ).toBeInTheDocument();
  });
});

describe("MemberDetail back link", () => {
  it("uses the shared back link to the members list", () => {
    renderWithI18n(<MemberDetail member={MEMBER} options={OPTIONS} />);

    const back = screen.getByRole("link", {
      name: new RegExp(i18n.t("dashboard.member.back") as string),
    });

    expect(back).toHaveAttribute("href", "/es/dashboard/members");
    expect(back).toHaveTextContent(`← ${i18n.t("dashboard.member.back")}`);
  });
});
