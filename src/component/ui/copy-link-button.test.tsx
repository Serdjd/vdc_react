import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import { CopyLinkButton } from "./copy-link-button";

beforeAll(async () => {
  await i18nReady;
});

/** userEvent.setup() installs its own clipboard stub, so the spy goes in after it. */
function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

function renderButton(path = "/es/registry?token=abc") {
  return renderWithI18n(
    <CopyLinkButton
      path={path}
      label={i18n.t("dashboard.forms.copyLink")}
      copiedLabel={i18n.t("dashboard.forms.copied")}
    />,
  );
}

describe("CopyLinkButton", () => {
  it("copies the absolute link and confirms with the copied label", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    stubClipboard(writeText);
    renderButton();

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    );

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/es/registry?token=abc`,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: i18n.t("dashboard.forms.copied"),
        }),
      ).toBeInTheDocument(),
    );
  });

  it("falls back to execCommand when the async clipboard rejects", async () => {
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", {
      value: exec,
      configurable: true,
    });
    const user = userEvent.setup();
    stubClipboard(vi.fn(async () => Promise.reject(new Error("denied"))));
    renderButton("/es/registry?token=xyz");

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    );

    expect(exec).toHaveBeenCalledWith("copy");
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: i18n.t("dashboard.forms.copied"),
        }),
      ).toBeInTheDocument(),
    );
  });

  it("keeps the label when every copy strategy fails", async () => {
    Object.defineProperty(document, "execCommand", {
      value: vi.fn(() => false),
      configurable: true,
    });
    const user = userEvent.setup();
    stubClipboard(vi.fn(async () => Promise.reject(new Error("denied"))));
    renderButton();

    await user.click(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    );

    expect(
      screen.getByRole("button", {
        name: i18n.t("dashboard.forms.copyLink"),
      }),
    ).toBeInTheDocument();
  });
});
