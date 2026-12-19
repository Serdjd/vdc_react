import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import NotFound from "./not-found";

vi.mock("next/navigation", () => ({
  useParams: () => ({ lng: "es" }),
}));

beforeAll(async () => {
  await i18nReady;
});

function t(key: string): string {
  return i18n.t(key) as string;
}

describe("NotFound", () => {
  it("shows a localized 404 with a way back to the dashboard", () => {
    renderWithI18n(<NotFound />);

    expect(
      screen.getByRole("heading", { name: t("dashboard.notFound.title") }),
    ).toBeInTheDocument();
    expect(screen.getByText(t("dashboard.notFound.body"))).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: t("dashboard.notFound.back") }),
    ).toHaveAttribute("href", "/es/dashboard");
  });
});
