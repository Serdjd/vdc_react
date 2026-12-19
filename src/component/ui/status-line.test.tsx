import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusLine } from "./status-line";

describe("StatusLine", () => {
  it("renders nothing without a message", () => {
    render(<StatusLine message={null} />);

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("announces the message with the ok tone", () => {
    render(<StatusLine message="Asistencia guardada." />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Asistencia guardada.");
    expect(status).toHaveClass("text-ok", "text-xs", "font-medium");
  });
});
