import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BackLink } from "./back-link";

describe("BackLink", () => {
  it("paints the shared back link with its arrow, destination and label", () => {
    render(
      <BackLink href="/es/dashboard/rehearsals" label="Volver a ensayos" />,
    );

    const link = screen.getByRole("link", { name: /Volver a ensayos/ });

    expect(link).toHaveAttribute("href", "/es/dashboard/rehearsals");
    expect(link).toHaveTextContent("← Volver a ensayos");
    expect(link).toHaveClass("text-green", "self-start");
  });
});
