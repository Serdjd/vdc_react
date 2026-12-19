import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./confirm-dialog";

function Harness({ onCancel = () => {} }: { onCancel?: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && (
        <ConfirmDialog
          title="¿Cancelar el ensayo?"
          onCancel={() => {
            onCancel();
            setOpen(false);
          }}
        >
          <p>El ensayo queda cancelado.</p>
          <button type="button" onClick={() => setOpen(false)}>
            Cerrar
          </button>
        </ConfirmDialog>
      )}
    </>
  );
}

describe("ConfirmDialog", () => {
  it("takes focus on mount, labels itself with the title and closes on Escape", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    render(<Harness onCancel={onCancel} />);

    const trigger = screen.getByRole("button", { name: "Abrir" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", {
      name: "¿Cancelar el ensayo?",
    });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
    expect(screen.getByText("El ensayo queda cancelado.")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("restores focus to the trigger when it unmounts", async () => {
    const user = userEvent.setup();

    render(<Harness />);

    const trigger = screen.getByRole("button", { name: "Abrir" });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });
});
