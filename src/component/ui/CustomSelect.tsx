"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface SelectOption {
  value: string;
  label: string;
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

export default function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Seleccionar…",
  className = "",
  dropdownClass = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  dropdownClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Close on Escape, navigate with arrows
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((o) => !o);
      return;
    }
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      onChange(options[Math.min(idx + 1, options.length - 1)].value);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      onChange(options[Math.max(idx - 1, 0)].value);
    }
  }

  const selected = useMemo(
    () => options.find((o) => o.value === value),
    [options, value],
  );

  return (
    <div ref={ref} className={`relative ${className}`}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={`w-full flex min-h-11 items-center justify-between gap-2 bg-surface border rounded-field px-3 py-2 text-[15px] text-ink transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green md:text-sm ${
          open ? "border-green" : "border-border-strong hover:border-green"
        }`}
      >
        <span className={selected ? "truncate" : "text-ink-2 truncate"}>
          {selected?.label ?? placeholder}
        </span>
        <span className="text-ink-2">
          <ChevronDown open={open} />
        </span>
      </button>

      {/* Dropdown list */}
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Opciones"
          className={`absolute top-[calc(100%+4px)] left-0 right-0 bg-surface border border-border-strong rounded-card shadow-2xl overflow-hidden z-50 overscroll-contain ${dropdownClass}`}
        >
          <div className="max-h-56 overflow-y-auto py-1">
            {options.map((opt) => {
              const isActive = opt.value === value;
              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={isActive}
                  tabIndex={0}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onChange(opt.value);
                      setOpen(false);
                    }
                  }}
                  className={`flex min-h-11 items-center justify-between px-3 py-2 text-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:bg-green-soft ${
                    isActive
                      ? "bg-green-soft text-green font-medium"
                      : "text-ink hover:bg-border/40"
                  }`}
                >
                  <span>{opt.label}</span>
                  {isActive && (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
