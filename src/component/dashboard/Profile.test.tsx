import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Profile from "./Profile";
import type { PhotoActionState } from "./photo-action";
import type { ProfileActionState } from "./profile-action";
import type { ProfileDetailsActionState } from "./profile-details-action";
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

const profileDetailsAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: ProfileDetailsActionState,
      _formData: FormData,
    ): Promise<ProfileDetailsActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./profile-details-action", () => ({ profileDetailsAction }));

const photoAction = vi.hoisted(() =>
  vi.fn(
    async (
      _state: PhotoActionState,
      _formData: FormData,
    ): Promise<PhotoActionState> => ({ status: "idle" }),
  ),
);

vi.mock("./photo-action", () => ({ photoAction }));

const PROFILE: ProfileView = {
  id: 1,
  fullName: "Sergio Doblado Muñoz",
  section: "Maderas",
  photoPath: null,
  phone: "600123456",
  email: "sergio@ejemplo.com",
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
  profileDetailsAction.mockClear();
  profileDetailsAction.mockImplementation(async () => ({ status: "idle" }));
  photoAction.mockClear();
  photoAction.mockImplementation(async () => ({ status: "idle" }));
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

describe("Profile personal details", () => {
  function personalCard(): HTMLElement {
    const heading = screen.getByRole("heading", {
      level: 2,
      name: i18n.t("dashboard.profile.personalTitle"),
    });
    const card = heading.closest("section");
    if (!card) throw new Error("the personal details card is not on the page");

    return card as HTMLElement;
  }

  async function openEditor(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.editPersonal"),
      }),
    );

    return personalCard();
  }

  it("paints the name, phone and email of the member", () => {
    renderWithI18n(<Profile profile={PROFILE} />);
    const card = within(personalCard());

    expect(card.getByText("Sergio Doblado Muñoz")).toBeInTheDocument();
    expect(card.getByText("600123456")).toBeInTheDocument();
    expect(card.getByText("sergio@ejemplo.com")).toBeInTheDocument();
  });

  it("paints a dash for missing phone and email", () => {
    renderWithI18n(
      <Profile profile={{ ...PROFILE, phone: null, email: null }} />,
    );
    const card = within(personalCard());

    expect(card.getAllByText("—")).toHaveLength(2);
  });

  it("opens a fresh editor with the current values and posts the edited details", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);
    const card = await openEditor(user);

    const name = within(card).getByLabelText(
      i18n.t("dashboard.forms.member.name"),
    );
    const phone = within(card).getByLabelText(
      i18n.t("dashboard.forms.member.phone"),
    );
    const email = within(card).getByLabelText(
      i18n.t("dashboard.forms.invite.email"),
    );

    expect(name).toHaveValue("Sergio Doblado Muñoz");
    expect(name).toBeRequired();
    expect(name).toHaveAttribute("maxLength", "120");
    expect(phone).toHaveValue("600123456");
    expect(phone).toBeRequired();
    expect(phone).toHaveAttribute("maxLength", "12");
    expect(phone).toHaveAttribute("inputMode", "tel");
    expect(email).toHaveValue("sergio@ejemplo.com");
    expect(email).toBeRequired();
    expect(email).toHaveAttribute("type", "email");

    await user.clear(name);
    await user.type(name, "Sergio Doblado");
    await user.clear(phone);
    await user.type(phone, "600654321");
    await user.clear(email);
    await user.type(email, "nuevo@ejemplo.com");
    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.profile.savePersonal"),
      }),
    );

    await waitFor(() => expect(profileDetailsAction).toHaveBeenCalled());
    const [state, formData] = profileDetailsAction.mock.calls[0];
    expect(state).toEqual({ status: "idle" });
    expect(formData.get("fullName")).toBe("Sergio Doblado");
    expect(formData.get("phone")).toBe("600654321");
    expect(formData.get("email")).toBe("nuevo@ejemplo.com");
    expect(formData.get("lng")).toBe("es");
  });

  it("confirms the saved personal details with a status line", async () => {
    const user = userEvent.setup();
    profileDetailsAction.mockResolvedValueOnce({ status: "success" });
    renderWithI18n(<Profile profile={PROFILE} />);
    const card = await openEditor(user);

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.profile.savePersonal"),
      }),
    );

    expect(await within(card).findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(within(card).queryByRole("alert")).toBeNull();
  });

  it("shows the validation copy of a rejected personal details save", async () => {
    const user = userEvent.setup();
    profileDetailsAction.mockResolvedValueOnce({
      status: "error",
      code: "invalidPhone",
    });
    renderWithI18n(<Profile profile={PROFILE} />);
    const card = await openEditor(user);

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.profile.savePersonal"),
      }),
    );

    expect(await within(card).findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.invalidPhone"),
    );
  });

  it("resets the editor and a failed save's error after cancelling and reopening", async () => {
    const user = userEvent.setup();
    profileDetailsAction.mockResolvedValueOnce({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
    });
    renderWithI18n(<Profile profile={PROFILE} />);
    const card = await openEditor(user);

    expect(within(card).queryByRole("alert")).toBeNull();
    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.profile.savePersonal"),
      }),
    );
    expect(await within(card).findByRole("alert")).toHaveTextContent(
      i18n.t("dashboard.forms.errors.forbidden"),
    );

    await user.click(
      within(card).getByRole("button", {
        name: i18n.t("dashboard.forms.cancel"),
      }),
    );
    expect(
      within(card).queryByLabelText(i18n.t("dashboard.forms.member.name")),
    ).toBeNull();

    await openEditor(user);
    expect(within(personalCard()).queryByRole("alert")).toBeNull();
    expect(
      within(personalCard()).getByLabelText(
        i18n.t("dashboard.forms.member.phone"),
      ),
    ).toHaveValue("600123456");
  });
});

describe("Profile photo upload", () => {
  it("lets the member pick a JPEG, PNG or WebP photo and posts it in the image field", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Profile profile={PROFILE} />);

    const picker = screen.getByLabelText(
      i18n.t("dashboard.profile.changePhoto"),
    );
    expect(picker).toHaveAttribute("type", "file");
    expect(picker).toHaveAttribute("name", "image");
    expect(picker).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");

    const file = new File(["abc"], "avatar.jpg", { type: "image/jpeg" });
    await user.upload(picker as HTMLInputElement, file);
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.uploadPhoto"),
      }),
    );

    await waitFor(() => expect(photoAction).toHaveBeenCalled());
    const [state, formData] = photoAction.mock.calls[0];
    expect(state).toEqual({ status: "idle" });
    // jsdom's `FormData(form)` drops the file metadata, so the multipart field itself is checked
    // here while `photo-action.test.ts` covers the sent File.
    expect(typeof formData.get("image")).not.toBe("string");
    expect(formData.get("image")).not.toBeNull();
    expect(formData.get("lng")).toBe("es");
  });

  it("confirms an uploaded photo with a status line", async () => {
    const user = userEvent.setup();
    photoAction.mockResolvedValueOnce({ status: "success" });
    renderWithI18n(<Profile profile={PROFILE} />);

    await user.upload(
      screen.getByLabelText(i18n.t("dashboard.profile.changePhoto")),
      new File(["abc"], "avatar.png", { type: "image/png" }),
    );
    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.profile.uploadPhoto"),
      }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      i18n.t("dashboard.forms.saved"),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each(["missingPhoto", "invalidPhotoType", "photoTooLarge"] as const)(
    "shows the validation copy of the %s rejection",
    async (code) => {
      const user = userEvent.setup();
      photoAction.mockResolvedValueOnce({ status: "error", code });
      renderWithI18n(<Profile profile={PROFILE} />);

      await user.upload(
        screen.getByLabelText(i18n.t("dashboard.profile.changePhoto")),
        new File(["abc"], "avatar.jpg", { type: "image/jpeg" }),
      );
      await user.click(
        screen.getByRole("button", {
          name: i18n.t("dashboard.profile.uploadPhoto"),
        }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        i18n.t(`dashboard.forms.errors.${code}`),
      );
    },
  );
});
