import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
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
  attendance: [
    {
      year: 2025,
      convoked: 10,
      confirmed: 8,
      denied: 1,
      attended: 7,
      missed: 2,
      noAnswer: 1,
      unmarked: 0,
      confirmedButMissed: 1,
    },
    {
      year: 2026,
      convoked: 2,
      confirmed: 2,
      denied: 0,
      attended: 1,
      missed: 1,
      noAnswer: 0,
      unmarked: 0,
      confirmedButMissed: 0,
    },
  ],
};

beforeAll(async () => {
  await i18nReady;
});

describe("Profile read mode", () => {
  it("paints the name, the section, the instrument chip and the initials avatar", () => {
    renderWithI18n(<Profile profile={PROFILE} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Sergio Doblado Muñoz",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Maderas")).toBeInTheDocument();
    expect(screen.getByText("Clarinete")).toBeInTheDocument();
    expect(screen.getByText("SD")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("reads the photo from the member photo proxy when the member has one", () => {
    renderWithI18n(
      <Profile profile={{ ...PROFILE, photoPath: "/photos/1.jpg" }} />,
    );

    const photo = screen.getByRole("img", { name: "Sergio Doblado Muñoz" });
    expect(photo).toHaveAttribute("src", "/api/members/1/photo");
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
          attendance: [
            {
              year: 2026,
              convoked: 0,
              confirmed: 0,
              denied: 0,
              attended: 0,
              missed: 0,
              noAnswer: 0,
              unmarked: 0,
              confirmedButMissed: 0,
            },
          ],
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

describe("Profile primary instrument editing", () => {
  it("hides the editor and notes it when the member plays no instruments", () => {
    renderWithI18n(<Profile profile={{ ...PROFILE, instruments: [] }} />);

    expect(
      screen.queryByRole("button", {
        name: i18n.t("dashboard.profile.editInstrument"),
      }),
    ).toBeNull();
    expect(
      screen.getByText(i18n.t("dashboard.profile.noPlayedInstruments")),
    ).toBeInTheDocument();
  });

  it("offers only the instruments of the member and submits the picked one", async () => {
    const user = userEvent.setup();
    profileAction.mockClear();
    renderWithI18n(<Profile profile={PROFILE} />);
    const edit = screen.getByRole("button", {
      name: i18n.t("dashboard.profile.editInstrument"),
    });

    expect(
      screen.queryByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    ).toBeNull();

    await user.click(edit);
    await user.click(
      screen.getByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    );

    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Clarinete",
      "Saxofón",
    ]);

    await user.click(screen.getByRole("option", { name: "Saxofón" }));
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.instrumentSave"),
      }),
    );

    await waitFor(() => expect(profileAction).toHaveBeenCalled());
    const [state, formData] = profileAction.mock.calls[0];
    expect(state).toEqual({ status: "idle" });
    expect(formData.get("playedInstrumentTypeId")).toBe("8");
    expect(formData.get("lng")).toBe("es");
  });

  it("closes the inline editor with cancel without submitting", async () => {
    const user = userEvent.setup();
    profileAction.mockClear();
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editInstrument"),
      }),
    );
    await user.click(
      screen.getByRole("button", { name: i18n.t("dashboard.forms.cancel") }),
    );

    expect(
      screen.queryByRole("combobox", {
        name: i18n.t("dashboard.profile.instrumentLabel"),
      }),
    ).toBeNull();
    expect(profileAction).not.toHaveBeenCalled();
  });
});
