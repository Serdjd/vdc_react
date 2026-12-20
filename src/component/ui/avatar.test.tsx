import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "./avatar";

describe("Avatar", () => {
  it("paints the member photo through the proxy when the member has one", () => {
    render(
      <Avatar
        id={3}
        name="Jorge Peña"
        photoPath="/photos/3.jpg"
        className="size-8 text-xs"
      />,
    );

    const photo = screen.getByRole("img", { name: "Jorge Peña" });
    expect(photo).toHaveAttribute("src", "/api/members/3/photo");
    expect(photo).toHaveAttribute("loading", "lazy");
    expect(photo).toHaveAttribute("decoding", "async");
    expect(photo).toHaveClass("size-full", "object-cover");
    expect(screen.queryByText("JP")).toBeNull();
  });

  it("falls back to the initials when the photo fails to load", () => {
    render(
      <Avatar
        id={3}
        name="Jorge Peña"
        photoPath="/photos/3.jpg"
        className="size-8 text-xs"
      />,
    );

    fireEvent.error(screen.getByRole("img", { name: "Jorge Peña" }));

    expect(screen.getByText("JP")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("paints the initials when the member has no photo", () => {
    render(
      <Avatar
        id={7}
        name="Valeria Núñez"
        photoPath={null}
        className="size-8 text-xs"
      />,
    );

    expect(screen.getByText("VN")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
