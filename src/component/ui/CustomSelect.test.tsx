import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent } from "react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import CustomSelect from "./CustomSelect";

const OPTIONS = [
  { value: "1", label: "Clarinete" },
  { value: "2", label: "Trombón" },
  { value: "3", label: "Bombo legüero" },
];

const COPY = {
  label: "Categoría",
  placeholder: "Elige una categoría",
  requiredMessage: "Elige una categoría",
  noOptionsLabel: "El servidor no devolvió categorías.",
};

describe("CustomSelect", () => {
  it("shows the placeholder and never renders a native select", () => {
    const { container } = render(
      <CustomSelect {...COPY} options={OPTIONS} name="categoryId" />,
    );

    expect(
      screen.getByRole("combobox", { name: COPY.label }),
    ).toHaveTextContent(COPY.placeholder);
    expect(container.querySelector("select")).toBeNull();
  });

  it("opens a list of its own with one option per value", async () => {
    const user = userEvent.setup();
    render(<CustomSelect {...COPY} options={OPTIONS} name="categoryId" />);

    await user.click(screen.getByRole("combobox", { name: COPY.label }));

    const list = screen.getByRole("listbox", { name: COPY.label });
    expect(list).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(OPTIONS.length);
  });

  it("renders the list outside the box it sits in, so a card cannot clip it", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div className="overflow-hidden" data-testid="card">
        <CustomSelect {...COPY} options={OPTIONS} name="categoryId" />
      </div>,
    );

    await user.click(screen.getByRole("combobox", { name: COPY.label }));

    const list = screen.getByRole("listbox", { name: COPY.label });
    expect(container).not.toContainElement(list);
    expect(document.body).toContainElement(list);
  });

  it("chooses with the mouse and reports the value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <CustomSelect
        {...COPY}
        options={OPTIONS}
        name="categoryId"
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole("combobox", { name: COPY.label }));
    await user.click(screen.getByRole("option", { name: "Trombón" }));

    expect(onChange).toHaveBeenCalledWith("2");
    expect(
      screen.getByRole("combobox", { name: COPY.label }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("follows the caller when it owns the value, as the list filters do", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <CustomSelect
        {...COPY}
        options={OPTIONS}
        value="1"
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole("combobox", { name: COPY.label }));
    await user.click(screen.getByRole("option", { name: "Bombo legüero" }));

    expect(onChange).toHaveBeenCalledWith("3");
    expect(
      screen.getByRole("combobox", { name: COPY.label }),
    ).toHaveTextContent("Clarinete");
  });

  it("opens and chooses with the keyboard, and closes on Escape", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <CustomSelect
        {...COPY}
        options={OPTIONS}
        name="categoryId"
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole("combobox", { name: COPY.label });
    trigger.focus();

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    await user.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("2");
  });

  it("sends the chosen value to the form action", async () => {
    const user = userEvent.setup();
    const submitted: (string | File | null)[] = [];

    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted.push(new FormData(event.currentTarget).get("categoryId"));
        }}
      >
        <CustomSelect {...COPY} options={OPTIONS} name="categoryId" />
        <button type="submit">Guardar</button>
      </form>,
    );

    await user.click(screen.getByRole("combobox", { name: COPY.label }));
    await user.click(screen.getByRole("option", { name: "Bombo legüero" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(submitted).toEqual(["3"]);
  });

  it("refuses an empty submit when it is required and names the problem", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <CustomSelect {...COPY} options={OPTIONS} name="categoryId" required />
        <button type="submit">Guardar</button>
      </form>,
    );

    const form = screen
      .getByRole("button", { name: "Guardar" })
      .closest("form");
    if (!form) throw new Error("the test form disappeared");

    fireEvent.submit(form);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      COPY.requiredMessage as string,
    );
  });

  it("never blocks a form whose required selector is disabled", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <CustomSelect
          {...COPY}
          options={OPTIONS}
          name="categoryId"
          required
          disabled
        />
        <button type="submit">Guardar</button>
      </form>,
    );

    const form = screen
      .getByRole("button", { name: "Guardar" })
      .closest("form");
    if (!form) throw new Error("the test form disappeared");

    fireEvent.submit(form);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lets a submit button opt out of validation with formNoValidate", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <CustomSelect {...COPY} options={OPTIONS} name="categoryId" required />
        <button type="submit" formNoValidate>
          Guardar
        </button>
      </form>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves a noValidate form to the server", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());

    render(
      <form onSubmit={onSubmit} noValidate>
        <CustomSelect {...COPY} options={OPTIONS} name="categoryId" required />
        <button type="submit">Guardar</button>
      </form>,
    );

    const form = screen
      .getByRole("button", { name: "Guardar" })
      .closest("form");
    if (!form) throw new Error("the test form disappeared");

    fireEvent.submit(form);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("drops the warning when a controlled parent supplies a value", () => {
    function Harness() {
      const [chosen, setChosen] = useState("");

      return (
        <form onSubmit={(event) => event.preventDefault()}>
          <CustomSelect
            {...COPY}
            options={OPTIONS}
            name="categoryId"
            value={chosen}
            onChange={setChosen}
            required
          />
          <button type="submit">Guardar</button>
          <button type="button" onClick={() => setChosen("2")}>
            externo
          </button>
        </form>
      );
    }

    render(<Harness />);

    const form = screen
      .getByRole("button", { name: "Guardar" })
      .closest("form");
    if (!form) throw new Error("the test form disappeared");

    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "externo" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("combobox", { name: COPY.label }),
    ).not.toHaveAttribute("aria-invalid");
  });

  it("cannot be opened while disabled, and submits nothing", async () => {
    const user = userEvent.setup();
    render(
      <CustomSelect {...COPY} options={OPTIONS} name="categoryId" disabled />,
    );

    const trigger = screen.getByRole("combobox", { name: COPY.label });
    expect(trigger).toBeDisabled();

    await user.click(trigger);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>("input[name='categoryId']")
        ?.disabled,
    ).toBe(true);
  });

  it("says so when the catalog came back empty", async () => {
    const user = userEvent.setup();
    render(<CustomSelect {...COPY} options={[]} name="categoryId" />);

    await user.click(screen.getByRole("combobox", { name: COPY.label }));

    expect(screen.getByText(COPY.noOptionsLabel)).toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});
