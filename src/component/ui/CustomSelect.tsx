"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export interface SelectOption {
  value: string;
  label: string;
}

/** Where the list opens, and the box it gets. */
interface PanelBox {
  style: CSSProperties;
}

const VIEWPORT_MARGIN = 8;
const GAP_TO_TRIGGER = 4;
const MIN_PANEL_WIDTH = 168;
const MAX_PANEL_HEIGHT = 256;
/** Below this much room the list prefers to open upwards. */
const PREFERRED_HEIGHT = 168;

/**
 * Measure the trigger and place the list against it, in viewport coordinates.
 *
 * The list is painted in a portal, so a card with `overflow-hidden` or a grid cell cannot clip it.
 * The box never leaves the viewport: it is at least as wide as its trigger, only grows past it for
 * a readable label while there is room, and its height is capped by the space on the side it opens
 * on.
 */
function measure(trigger: HTMLElement): PanelBox {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const width = Math.max(
    Math.min(rect.width, viewportWidth - VIEWPORT_MARGIN * 2),
    Math.min(MIN_PANEL_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2),
  );
  const left = Math.min(
    Math.max(rect.left, VIEWPORT_MARGIN),
    viewportWidth - width - VIEWPORT_MARGIN,
  );

  const spaceBelow =
    viewportHeight - rect.bottom - GAP_TO_TRIGGER - VIEWPORT_MARGIN;
  const spaceAbove = rect.top - GAP_TO_TRIGGER - VIEWPORT_MARGIN;
  const opensAbove = spaceBelow < PREFERRED_HEIGHT && spaceAbove > spaceBelow;
  const space = Math.max(opensAbove ? spaceAbove : spaceBelow, 0);

  return {
    style: {
      left,
      width,
      maxHeight: Math.min(space, MAX_PANEL_HEIGHT),
      ...(opensAbove
        ? { bottom: viewportHeight - rect.top + GAP_TO_TRIGGER }
        : { top: rect.bottom + GAP_TO_TRIGGER }),
    },
  };
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/**
 * The product's own selector: a trigger and a list we draw, never the browser's option list.
 *
 * It behaves like the native control it replaces so the Server Actions around it keep working:
 * `name` feeds a hidden input, a `required` selector refuses an empty submit instead of sending it,
 * and a `disabled` one cannot be opened and submits nothing.
 *
 * The copy arrives as props (`label`, `placeholder`, `requiredMessage`, `noOptionsLabel`) because
 * this is a UI primitive: the caller owns the strings, so every language stays in one place.
 */
export default function CustomSelect({
  label,
  id,
  name,
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder,
  required = false,
  requiredMessage,
  noOptionsLabel,
  disabled = false,
  className = "",
  dropdownClass = "",
}: {
  /** Accessible name of the list, usually the field label the caller already renders. */
  label: string;
  id?: string;
  name?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  /**
   * The guard that replaces the native `required` attribute.
   *
   * `requiredMessage` is the only feedback a refused submit can give, so the pair is typed as a
   * union: asking for `required` without a message does not compile.
   */
  requiredMessage?: string;
  required?: boolean;
  noOptionsLabel?: string;
  disabled?: boolean;
  className?: string;
  dropdownClass?: string;
} & ({ required?: false } | { required: true; requiredMessage: string })) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [activeIndex, setActiveIndex] = useState(0);
  const [missing, setMissing] = useState(false);
  const [box, setBox] = useState<PanelBox | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const listId = useId();
  const errorId = useId();
  const generatedId = useId();
  const triggerId = id ?? generatedId;

  const current = value ?? internalValue;
  const selected = options.find((option) => option.value === current);
  // Derived, not stored: a controlled parent that supplies a value after a refused submit clears
  // the warning without a second state to keep in sync.
  const showMissing = missing && current === "";
  const empty = options.length === 0;

  function commit(next: string) {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
    setMissing(false);
  }

  function openList() {
    if (disabled) return;

    const index = options.findIndex((option) => option.value === current);
    setActiveIndex(index >= 0 ? index : 0);
    setOpen(true);
  }

  const closeList = useCallback(() => {
    setOpen(false);
    setBox(null);
  }, []);

  function choose(option: SelectOption) {
    commit(option.value);
    closeList();
    triggerRef.current?.focus();
  }

  // Place the list next to the trigger, and keep it there while the page moves.
  useEffect(() => {
    if (!open) return;

    function update() {
      if (triggerRef.current) setBox(measure(triggerRef.current));
    }

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  // A click anywhere outside the trigger and its list closes it.
  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;

      closeList();
    }

    document.addEventListener("mousedown", handleOutside);

    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open, closeList]);

  // Keep the highlighted option visible while the keyboard walks the list.
  useEffect(() => {
    if (!open) return;

    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex]);

  /**
   * The native control blocked an empty submit by itself; this one has to do it.
   *
   * The listener sits on the form in the capture phase, so it runs before the Server Action the
   * form carries and stops it there instead of sending a value the backend would reject.
   */
  useEffect(() => {
    if (!required) return;

    const form = triggerRef.current?.closest("form");
    if (!form) return;

    function handleSubmit(event: Event) {
      // Native parity: a disabled control is barred from constraint validation, so it must not block
      // the submit; a form marked `noValidate`, or a submitter that opted out with `formNoValidate`,
      // asked for no client validation at all.
      const submitter = (event as SubmitEvent).submitter;
      if (
        disabled ||
        current !== "" ||
        form?.noValidate ||
        (submitter instanceof HTMLButtonElement && submitter.formNoValidate)
      )
        return;

      event.preventDefault();
      event.stopPropagation();
      setMissing(true);
      triggerRef.current?.focus();
    }

    form.addEventListener("submit", handleSubmit, true);

    return () => form.removeEventListener("submit", handleSubmit, true);
  }, [required, current, disabled]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        closeList();
      }
      return;
    }

    if (event.key === "Tab") {
      if (open) closeList();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) =>
        Math.min(Math.max(index + step, 0), options.length - 1),
      );
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const option = options[activeIndex];
      if (option) choose(option);
    }
  }

  return (
    <div className={`relative ${className}`}>
      {name && (
        <input type="hidden" name={name} value={current} disabled={disabled} />
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        onClick={() => (open ? closeList() : openList())}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={showMissing || undefined}
        aria-describedby={showMissing ? errorId : undefined}
        aria-activedescendant={
          open && options[activeIndex] ? `${listId}-${activeIndex}` : undefined
        }
        className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-field border bg-surface py-2 pl-3 pr-3 text-left text-[15px] text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green disabled:cursor-not-allowed disabled:opacity-60 md:text-sm ${
          open
            ? "border-green"
            : showMissing
              ? "border-danger"
              : "border-border-strong hover:border-green"
        }`}
      >
        <span className={`truncate ${selected ? "" : "text-ink-2"}`}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <span className="flex size-5 shrink-0 items-center justify-center text-ink-2">
          <ChevronDown open={open} />
        </span>
      </button>

      {open &&
        box &&
        createPortal(
          <div
            ref={panelRef}
            id={listId}
            role="listbox"
            aria-label={label}
            style={box.style}
            className={`fixed z-50 overflow-hidden rounded-card border border-border-strong bg-surface shadow-2xl overscroll-contain ${dropdownClass}`}
          >
            <div className="max-h-[inherit] overflow-y-auto py-1">
              {empty ? (
                <p className="px-3 py-2 text-sm text-ink-2">{noOptionsLabel}</p>
              ) : (
                options.map((option, index) => {
                  const isSelected = option.value === current;
                  const isActive = index === activeIndex;

                  return (
                    /* biome-ignore lint/a11y/useKeyWithClickEvents: the combobox owns keyboard
                       selection; an option is never focused (tabIndex -1, mousedown prevented). */
                    <div
                      key={option.value}
                      ref={(node) => {
                        optionRefs.current[index] = node;
                      }}
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(option)}
                      onMouseEnter={() => setActiveIndex(index)}
                      title={option.label}
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm transition-colors ${
                        isSelected
                          ? "bg-green-soft font-medium text-green"
                          : "text-ink"
                      } ${isActive && !isSelected ? "bg-border/40" : ""}`}
                    >
                      <span className="truncate">{option.label}</span>
                      {isSelected && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          aria-hidden="true"
                          className="shrink-0"
                        >
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                        </svg>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}

      {showMissing && (
        <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
          {requiredMessage}
        </p>
      )}
    </div>
  );
}
