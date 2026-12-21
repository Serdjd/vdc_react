import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { registrySubmit } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Registry, { type SectionOption } from "./Registry";

const endpoints = vi.hoisted(() => ({
  register: vi.fn(),
  authenticate: vi.fn(),
  authenticatedUser: vi.fn(),
}));

vi.mock("@/lib/api/endpoints/auth", () => endpoints);

const INSTRUMENTS = [{ id: 1, label: "Clarinete" }];
const SECTIONS: SectionOption[] = [
  { id: 2, label: "Maderas" },
  { id: 4, label: "Metales" },
];
const VALID_TOKEN = "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b";

beforeAll(async () => {
  await i18nReady;
});

beforeEach(() => {
  endpoints.register.mockReset();
  endpoints.register.mockRejectedValue(
    new ApiError("the backend refused the signup", 400, {
      detail: "the backend refused the signup",
    }),
  );
});

function signupForm(groupId?: string): FormData {
  const form = new FormData();
  form.set("email", "nuevo@ejemplo.com");
  form.set("password", "Secret1!");
  form.set("username", "Ana");
  form.set("surnames", "Pérez");
  form.set("invitationToken", VALID_TOKEN);
  form.set("phone", "600000000");
  form.set("lng", "es");
  if (groupId !== undefined) form.set("groupId", groupId);
  return form;
}

async function advanceToPerson(
  user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
  await user.type(
    screen.getByLabelText(i18n.t("registry.invitationToken")),
    VALID_TOKEN,
  );
  await user.click(
    screen.getByRole("button", {
      name: i18n.t("dashboard.register.step.invitation.action"),
    }),
  );
  await screen.findByRole("heading", {
    name: i18n.t("dashboard.register.step.person.title"),
  });
}

async function fillPerson(
  user: ReturnType<typeof userEvent.setup>,
  section?: string,
): Promise<void> {
  await user.type(screen.getByLabelText(i18n.t("registry.username")), "Ana");
  await user.type(screen.getByLabelText(i18n.t("registry.surnames")), "Pérez");
  await user.type(screen.getByLabelText(i18n.t("registry.phone")), "600000000");
  if (section) {
    await user.click(
      screen.getByRole("combobox", { name: i18n.t("registry.section") }),
    );
    await user.click(await screen.findByRole("option", { name: section }));
  }
  await user.click(
    screen.getByRole("button", { name: i18n.t("dashboard.register.continue") }),
  );
  await screen.findByRole("heading", {
    name: i18n.t("dashboard.register.step.access.title"),
  });
}

async function submitSignup(
  user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
  await user.type(
    screen.getByLabelText(i18n.t("login.email")),
    "nuevo@ejemplo.com",
  );
  await user.type(screen.getByLabelText(i18n.t("login.password")), "Secret1!");
  await user.click(
    screen.getByRole("button", { name: i18n.t("registry.button.text") }),
  );
}

describe("Registry invitation token", () => {
  it("prefills the invitation code from the link", () => {
    renderWithI18n(
      <Registry
        lng="es"
        instrumentTypes={INSTRUMENTS}
        sections={SECTIONS}
        initialToken="3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b"
      />,
    );

    expect(
      screen.getByLabelText(i18n.t("registry.invitationToken")),
    ).toHaveValue("3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b");
  });

  it("starts empty when the visitor arrived without a link", () => {
    renderWithI18n(
      <Registry lng="es" instrumentTypes={INSTRUMENTS} sections={SECTIONS} />,
    );

    expect(
      screen.getByLabelText(i18n.t("registry.invitationToken")),
    ).toHaveValue("");
  });
});

describe("Registry section selector", () => {
  it("offers the active sections from the prop with the helper copy", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <Registry lng="es" instrumentTypes={INSTRUMENTS} sections={SECTIONS} />,
    );
    await advanceToPerson(user);

    expect(
      screen.getByText(i18n.t("registry.sectionHint")),
    ).toBeInTheDocument();

    const select = screen.getByRole("combobox", {
      name: i18n.t("registry.section"),
    });
    expect(select).toHaveTextContent(i18n.t("registry.sectionPlaceholder"));
    await user.click(select);
    expect(
      await screen.findByRole("option", { name: "Maderas" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Metales" })).toBeInTheDocument();
  });

  it("carries the chosen section through the steps and posts it as groupId", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <Registry lng="es" instrumentTypes={INSTRUMENTS} sections={SECTIONS} />,
    );
    await advanceToPerson(user);
    await fillPerson(user, "Maderas");

    expect(
      document.querySelector<HTMLInputElement>(
        'input[type="hidden"][name="groupId"]',
      )?.value,
    ).toBe("2");

    await submitSignup(user);
    await waitFor(() => expect(endpoints.register).toHaveBeenCalledTimes(1));

    expect(endpoints.register.mock.calls[0][0]).toMatchObject({
      email: "nuevo@ejemplo.com",
      username: "Ana",
      surnames: "Pérez",
      phone: "600000000",
      invitationToken: VALID_TOKEN,
      groupId: 2,
    });
  });

  it("omits groupId when no section was chosen", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <Registry lng="es" instrumentTypes={INSTRUMENTS} sections={SECTIONS} />,
    );
    await advanceToPerson(user);
    await fillPerson(user);

    expect(document.querySelector('input[name="groupId"]')).toBeNull();

    await submitSignup(user);
    await waitFor(() => expect(endpoints.register).toHaveBeenCalledTimes(1));

    const payload = endpoints.register.mock.calls[0][0];
    expect(payload).not.toHaveProperty("groupId");
  });

  it("shows the backend's missing-section detail in the person step", async () => {
    const user = userEvent.setup();
    endpoints.register.mockRejectedValue(
      new ApiError("the registration must choose a section", 400, {
        detail: "the registration must choose a section",
      }),
    );
    renderWithI18n(
      <Registry lng="es" instrumentTypes={INSTRUMENTS} sections={SECTIONS} />,
    );
    await advanceToPerson(user);
    await fillPerson(user);
    await submitSignup(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "the registration must choose a section",
    );
    expect(
      screen.getByRole("heading", {
        name: i18n.t("dashboard.register.step.person.title"),
      }),
    ).toBeInTheDocument();
  });
});

describe("registrySubmit groupId", () => {
  it("sends a positive integer section id", async () => {
    await registrySubmit(initialAuthFormState, signupForm("4"));

    expect(endpoints.register.mock.calls[0][0]).toMatchObject({
      groupId: 4,
    });
  });

  it.each(["abc", "0", "-3"])(
    "omits a section id that is not a positive integer (%s)",
    async (value) => {
      await registrySubmit(initialAuthFormState, signupForm(value));

      expect(endpoints.register.mock.calls[0][0]).not.toHaveProperty("groupId");
    },
  );

  it("omits the section when the field is empty or absent", async () => {
    await registrySubmit(initialAuthFormState, signupForm(""));

    expect(endpoints.register.mock.calls[0][0]).not.toHaveProperty("groupId");

    endpoints.register.mockClear();
    await registrySubmit(initialAuthFormState, signupForm());

    expect(endpoints.register.mock.calls[0][0]).not.toHaveProperty("groupId");
  });
});
