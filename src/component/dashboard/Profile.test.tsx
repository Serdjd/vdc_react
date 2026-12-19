import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Profile from "./Profile";
import type { ProfileActionState } from "./profile-action";
import type { ProfileView } from "./view";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

const profileAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: ProfileActionState,
      _formData: FormData,
    ): Promise<ProfileActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./profile-action", () => ({ profileAction }));

const PROFILE: ProfileView = {
  id: 1,
  fullName: "Sergio Doblado Muñoz",
  section: "Maderas",
  photoPath: null,
  instruments: [
    { id: 5, name: "Clarinete", primary: true },
    { id: 8, name: "Saxofón", primary: false },
  ],
  instrumentOptions: [
    { id: 5, label: "Clarinete" },
    { id: 8, label: "Saxofón" },
    { id: 9, label: "Flauta" },
    { id: 10, label: "Trompeta" },
  ],
  attendance: [
    { year: 2025, convoked: 10, attended: 7 },
    { year: 2026, convoked: 2, attended: 1 },
  ],
};

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  profileAction.mockClear();
  profileAction.mockImplementation(async () => ({ status: "idle" }));
});

describe("Profile read mode", () => {
  it("paints the name, the section, the instrument chips and the initials avatar", () => {
    renderWithI18n(<Profile profile={PROFILE} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Sergio Doblado Muñoz",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Maderas")).toBeInTheDocument();
    expect(screen.getByText("Clarinete")).toBeInTheDocument();
    expect(screen.getByText("Saxofón")).toBeInTheDocument();
    expect(screen.getByText("SD")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("paints one chip per played instrument with the primary visibly marked", () => {
    renderWithI18n(<Profile profile={PROFILE} />);

    const marker = screen.getByText(i18n.t("dashboard.profile.primaryMarker"));
    expect(marker.parentElement).toHaveTextContent("Clarinete");
    expect(marker.parentElement).not.toHaveTextContent("Saxofón");
  });

  it("reads the photo from the member photo proxy when the member has one", () => {
    renderWithI18n(
      <Profile profile={{ ...PROFILE, photoPath: "/photos/1.jpg" }} />,
    );

    const photo = screen.getByRole("img", { name: "Sergio Doblado Muñoz" });
    expect(photo).toHaveAttribute("src", "/api/members/1/photo");
  });

  it("falls back to the initials when the photo fails to load", () => {
    renderWithI18n(
      <Profile profile={{ ...PROFILE, photoPath: "/photos/1.jpg" }} />,
    );

    fireEvent.error(screen.getByRole("img", { name: "Sergio Doblado Muñoz" }));

    expect(screen.getByText("SD")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("renders the unavailable message when there is no profile", () => {
    renderWithI18n(<Profile profile={null} />);

    expect(
      screen.getByText(i18n.t("dashboard.profile.unavailable")),
    ).toBeInTheDocument();
  });
});

describe("Profile rehearsals statistics", () => {
  it("paints the latest year's percentage, counts and progress bar", () => {
    renderWithI18n(<Profile profile={PROFILE} />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: i18n.t("dashboard.profile.statsTitle"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(i18n.t("dashboard.profile.rehearsals")),
    ).toBeInTheDocument();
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
    expect(bar.firstElementChild).toHaveStyle({ width: "50%" });
  });

  it("shows the empty state when there are no attendance entries", () => {
    renderWithI18n(<Profile profile={{ ...PROFILE, attendance: [] }} />);

    expect(
      screen.getByText(i18n.t("dashboard.profile.noAttendance")),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("paints a dash instead of a percentage when nobody was convoked", () => {
    renderWithI18n(
      <Profile
        profile={{
          ...PROFILE,
          attendance: [{ year: 2026, convoked: 0, attended: 0 }],
        }}
      />,
    );

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", {
        name: i18n.t("dashboard.profile.attendanceLabel"),
      }),
    ).toHaveAttribute("aria-valuenow", "0");
  });
});

describe("Profile played instruments editing", () => {
  it("notes it and lets the member add the first instrument when they play none", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={{ ...PROFILE, instruments: [] }} />);

    expect(
      screen.getByText(i18n.t("dashboard.profile.noInstrumentsNote")),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );

    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Clarinete", "Saxofón", "Flauta", "Trompeta"]);

    await user.click(screen.getByRole("option", { name: "Clarinete" }));

    expect(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    ).toHaveTextContent("Clarinete");

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.saveInstruments"),
      }),
    );

    await waitFor(() => expect(profileAction).toHaveBeenCalled());
    const [, formData] = profileAction.mock.calls[0];
    expect(formData.getAll("playedInstrumentTypeIds")).toEqual(["5"]);
    expect(formData.get("primaryPlayedInstrumentTypeId")).toBe("5");
  });

  it("offers only the unselected catalog instruments to add", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );

    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Flauta", "Trompeta"]);
  });

  it("keeps an added instrument selected and ready to remove", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Flauta" }));

    expect(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.removeInstrumentLabel", {
          name: "Flauta",
        }),
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );

    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Trompeta"]);
  });

  it("reassigns the primary to the first remaining instrument when it is removed", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.removeInstrumentLabel", {
          name: "Clarinete",
        }),
      }),
    );

    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.profile.removeInstrumentLabel", {
          name: "Clarinete",
        }),
      }),
    ).toBeNull();
    expect(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    ).toHaveTextContent("Saxofón");
  });

  it("does not let the member remove the last instrument", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <Profile
        profile={{
          ...PROFILE,
          instruments: [{ id: 5, name: "Clarinete", primary: true }],
        }}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );

    expect(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.removeInstrumentLabel", {
          name: "Clarinete",
        }),
      }),
    ).toBeDisabled();
  });

  it("offers only the selected instruments as primary", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    );

    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Clarinete", "Saxofón"]);
  });

  it("posts the selected instruments and the chosen primary", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Flauta" }));
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Saxofón" }));
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.saveInstruments"),
      }),
    );

    await waitFor(() => expect(profileAction).toHaveBeenCalled());
    const [state, formData] = profileAction.mock.calls[0];
    expect(state).toEqual({ status: "idle" });
    expect(formData.getAll("playedInstrumentTypeIds")).toEqual(["5", "8", "9"]);
    expect(formData.get("primaryPlayedInstrumentTypeId")).toBe("8");
    expect(formData.get("lng")).toBe("es");
  });

  it("closes the inline editor with cancel without submitting", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("button", { name: i18n.t("dashboard.forms.cancel") }),
    );

    expect(
      screen.queryByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    ).toBeNull();
    expect(profileAction).not.toHaveBeenCalled();
  });

  it("resets the editor and a failed save's error after cancelling and reopening", async () => {
    const user = userEvent.setup();
    profileAction.mockResolvedValueOnce({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
    });
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.addInstrument"),
      }),
    );
    await user.click(screen.getByRole("option", { name: "Flauta" }));
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.saveInstruments"),
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.forbidden"),
    );

    await user.click(
      screen.getByRole("button", { name: i18n.t("dashboard.forms.cancel") }),
    );
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );

    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.profile.removeInstrumentLabel", {
          name: "Flauta",
        }),
      }),
    ).toBeNull();
  });
});

describe("Profile save feedback", () => {
  it("confirms the instruments save with a status line", async () => {
    const user = userEvent.setup();
    profileAction.mockResolvedValueOnce({ status: "success" });
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstruments"),
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.saveInstruments"),
      }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
