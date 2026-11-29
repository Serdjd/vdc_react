import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import LoadingScreen from "./loading-screen";

beforeAll(async () => {
  await i18nReady;
});

describe("LoadingScreen", () => {
  it("announces the wait once and shows the band crest", () => {
    const { container } = renderWithI18n(<LoadingScreen />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(i18n.t("dashboard.loading"));
    expect(status).toHaveAttribute("aria-live", "polite");

    const logo = container.querySelector("img");
    expect(logo).not.toBeNull();
    expect(decodeURIComponent(logo?.getAttribute("src") ?? "")).toContain(
      "logo-banda",
    );
  });
});
