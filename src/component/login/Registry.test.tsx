import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { i18n, i18nReady, renderWithI18n } from "@/test/render";
import Registry from "./Registry";

const INSTRUMENTS = [{ id: 1, label: "Clarinete" }];

beforeAll(async () => {
  await i18nReady;
});

describe("Registry invitation token", () => {
  it("prefills the invitation code from the link", () => {
    renderWithI18n(
      <Registry
        lng="es"
        instrumentTypes={INSTRUMENTS}
        initialToken="3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b"
      />,
    );

    expect(
      screen.getByLabelText(i18n.t("registry.invitationToken")),
    ).toHaveValue("3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b");
  });

  it("starts empty when the visitor arrived without a link", () => {
    renderWithI18n(<Registry lng="es" instrumentTypes={INSTRUMENTS} />);

    expect(
      screen.getByLabelText(i18n.t("registry.invitationToken")),
    ).toHaveValue("");
  });
});
