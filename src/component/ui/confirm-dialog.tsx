"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

/**
 * The shared confirmation dialog (S5): a labelled modal surface that takes and restores focus,
 * closes on Escape and leaves the confirm form to its children.
 *
 * The dialog names itself through the heading it renders, so every caller announces the same title
 * a sighted reader sees, and Escape is handled on the surface wherever focus sits inside it.
 */
export function ConfirmDialog({
  title,
  description,
  onCancel,
  children,
}: {
  title: string;
  description?: ReactNode;
  onCancel: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const surface = useRef<HTMLDivElement>(null);
  const restore = useRef<Element | null>(null);

  useEffect(() => {
    restore.current = document.activeElement;
    surface.current?.focus();

    return () => {
      if (restore.current instanceof HTMLElement) restore.current.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-ink/40" aria-hidden="true" />
      <div
        ref={surface}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;

          event.stopPropagation();
          onCancel();
        }}
        className="relative flex max-h-full w-full max-w-[520px] flex-col overflow-y-auto rounded-card border border-border bg-surface focus:outline-none"
      >
        <div className="flex flex-col gap-1 border-b border-border px-4 py-4 sm:px-5">
          <h2 id={titleId} className="text-ink text-lg font-semibold">
            {title}
          </h2>
          {description}
        </div>
        {children}
      </div>
    </div>
  );
}

export default ConfirmDialog;
