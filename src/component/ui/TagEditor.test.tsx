import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import TagEditor, { type TagChoice } from "./TagEditor";

const OPTIONS: TagChoice[] = [
  { id: 1, name: "Clarinete" },
  { id: 2, name: "Trombón" },
  { id: 3, name: "Bombo legüero" },
];

const COPY = {
  label: "Etiquetas",
  addLabel: "Añade una etiqueta",
  removeLabel: (name: string) => `Quitar ${name}`,
  emptyCatalogLabel: "El servidor no devolvió etiquetas.",
};

/** The fields a form submit would send for `name`, in document order. */
function fields(container: HTMLElement, name: string): string[] {
  return Array.from(
    container.querySelectorAll<HTMLInputElement>(
      `input[type="hidden"][name="${name}"]`,
    ),
  ).map((input) => input.value);
}

describe("TagEditor", () => {
  it("renders the default selection as chips with one field each", () => {
    const { container } = render(
      <TagEditor {...COPY} options={OPTIONS} defaultSelected={[1, 2]} />,
    );

    expect(screen.getByText(COPY.label)).toBeInTheDocument();
    expect(screen.getByText("Clarinete")).toBeInTheDocument();
    expect(screen.getByText("Trombón")).toBeInTheDocument();
    expect(fields(container, "tagIds")).toEqual(["1", "2"]);
  });

  it("drops one chip and its field when its ✕ is pressed", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TagEditor {...COPY} options={OPTIONS} defaultSelected={[1, 2]} />,
    );

    await user.click(
      screen.getByRole("button", { name: COPY.removeLabel("Clarinete") }),
    );

    expect(screen.queryByText("Clarinete")).toBeNull();
    expect(
      screen.queryByRole("button", { name: COPY.removeLabel("Clarinete") }),
    ).toBeNull();
    expect(screen.getByText("Trombón")).toBeInTheDocument();
    expect(fields(container, "tagIds")).toEqual(["2"]);
  });

  it("never offers an already selected tag in the picker", async () => {
    const user = userEvent.setup();
    render(<TagEditor {...COPY} options={OPTIONS} defaultSelected={[1]} />);

    await user.click(screen.getByRole("combobox", { name: COPY.label }));

    expect(screen.queryByRole("option", { name: "Clarinete" })).toBeNull();
    expect(screen.getByRole("option", { name: "Trombón" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Bombo legüero" }),
    ).toBeInTheDocument();
  });

  it("adds a chip and a field, and leaves the picker on its placeholder", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TagEditor {...COPY} options={OPTIONS} defaultSelected={[1]} />,
    );

    const picker = screen.getByRole("combobox", { name: COPY.label });
    await user.click(picker);
    await user.click(screen.getByRole("option", { name: "Trombón" }));

    expect(screen.getByText("Trombón")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: COPY.removeLabel("Trombón") }),
    ).toBeInTheDocument();
    expect(fields(container, "tagIds")).toEqual(["1", "2"]);
    expect(
      screen.getByRole("combobox", { name: COPY.label }),
    ).toHaveTextContent(COPY.addLabel);
  });

  it("hides the picker once every catalog tag is attached", async () => {
    const { container } = render(
      <TagEditor
        {...COPY}
        options={OPTIONS}
        defaultSelected={OPTIONS.map((o) => o.id)}
      />,
    );

    expect(container.querySelector('input[name="tagIds"]')).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Quitar/ })).toHaveLength(
      OPTIONS.length,
    );
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByText(COPY.emptyCatalogLabel as string)).toBeNull();
  });

  it("reports an empty catalog instead of a picker", () => {
    render(<TagEditor {...COPY} options={[]} defaultSelected={[]} />);

    expect(screen.getByText(COPY.emptyCatalogLabel)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("marks the section only when the caller asks for it", () => {
    const { container, unmount } = render(
      <TagEditor
        {...COPY}
        options={OPTIONS}
        defaultSelected={[1]}
        sectionMarker={{ name: "tagSection" }}
      />,
    );

    expect(fields(container, "tagSection")).toEqual(["1"]);
    unmount();

    const plain = render(
      <TagEditor {...COPY} options={OPTIONS} defaultSelected={[1]} />,
    );

    expect(fields(plain.container, "tagSection")).toEqual([]);
  });
});
