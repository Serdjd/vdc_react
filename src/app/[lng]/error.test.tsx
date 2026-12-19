import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import ErrorScreen from "./error";

beforeAll(async () => {
  await i18nReady;
});

function t(key: string): string {
  return i18n.t(key) as string;
}

describe("ErrorScreen", () => {
  it("shows localized copy, logs the error once and retries when asked", async () => {
    const user = userEvent.setup();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const reset = vi.fn();
    const error = Object.assign(new Error("boom"), { digest: "abc123" });

    renderWithI18n(<ErrorScreen error={error} reset={reset} />);

    expect(
      screen.getByRole("heading", {
        name: t("dashboard.errorBoundary.title"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("dashboard.errorBoundary.body")),
    ).toBeInTheDocument();

    // The failure is logged once per mount, not on every render.
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(error);

    expect(reset).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", {
        name: t("dashboard.errorBoundary.retry"),
      }),
    );

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
