import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import DashboardShell from "./DashboardShell";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
  usePathname: () => "/es/dashboard",
}));

vi.mock("@/lib/auth/actions", () => ({ logoutSubmit: vi.fn() }));

beforeAll(async () => {
  await i18nReady;
});

/** The circular avatar button of the header, named by the copy that opens the menu. */
function avatarButton(): HTMLElement {
  return screen.getByRole("button", {
    name: i18n.t("dashboard.account.menuLabel"),
  });
}

function renderShell() {
  return renderWithI18n(
    <DashboardShell userName="Sergio Doblado Muñoz">
      <p>contenido</p>
    </DashboardShell>,
  );
}

describe("DashboardShell account menu", () => {
  it("shows the avatar button instead of the user name and the logout link", () => {
    renderShell();
    const button = avatarButton();

    expect(screen.queryByText("Sergio Doblado Muñoz")).toBeNull();
    expect(
      screen.queryByRole("button", { name: i18n.t("logout.text") }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: i18n.t("logout.text") }),
    ).toBeNull();
    expect(button).toHaveTextContent("SD");
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls");
  });

  it("opens the menu with the profile link and the logout action", async () => {
    const user = userEvent.setup();
    renderShell();
    const button = avatarButton();

    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu");
    expect(button).toHaveAttribute("aria-controls", menu.id);
    const profile = within(menu).getByRole("menuitem", {
      name: i18n.t("dashboard.account.profile"),
    });
    expect(profile).toHaveAttribute("href", "/es/dashboard/profile");
    const logout = within(menu).getByRole("menuitem", {
      name: i18n.t("logout.text"),
    });
    expect(logout).toHaveAttribute("type", "submit");
  });

  it("closes the menu on Escape and returns focus to the avatar button", async () => {
    const user = userEvent.setup();
    renderShell();
    const button = avatarButton();

    await user.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes the menu when clicking outside it", async () => {
    const user = userEvent.setup();
    renderShell();
    const button = avatarButton();

    await user.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.click(screen.getByText("contenido"));

    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("DashboardShell frame", () => {
  it("keeps the brand and paints the page content", () => {
    renderShell();

    expect(
      screen.getAllByText(i18n.t("dashboard.nav.brand")).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });
});
