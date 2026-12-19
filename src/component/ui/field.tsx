import type { ComponentProps, ReactNode } from "react";

/**
 * The one field of the product, shared by every form (S8).
 *
 * The boundary is `border-border-strong` rather than `border-border` on purpose: the soft line
 * measures 1.7:1 on a card, so the control edge would be decoration; `#97896f` measures 3.43:1 and
 * the control stays visible without leaning on the placeholder. `min-h-11` and `text-[15px]` keep
 * the touch target and the type legible at 375 px; `md:text-sm` returns to the desktop scale.
 *
 * Controls carry no width class here: inside `Field` (a flex column) and inside a grid cell they
 * stretch, and a caller that needs a fixed width passes one (`w-40`) without a conflict.
 */
export const CONTROL_CLASS = [
  "min-h-11 rounded-field border border-border-strong bg-surface px-3 py-2",
  "text-[15px] text-ink placeholder:text-ink-2 md:text-sm",
  "transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green",
  "disabled:cursor-not-allowed disabled:opacity-60",
].join(" ");

/** The micro-caption above a field, and every legend that has to match it. */
export const LABEL_TEXT = "text-ink-2 text-xs uppercase tracking-wide";

/**
 * Label, control, optional hint and inline error. `children` is the control itself, so a
 * `<TextInput>` or a `CustomSelect` can sit inside without a wrapper prop.
 *
 * When `hint` or `error` is set, the control points at it with
 * `aria-describedby={`${id}-hint`}` / `${id}-error`.
 */
export function Field({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={LABEL_TEXT}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger text-xs">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-ink-2 text-xs">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** A single-line field. */
export function TextInput({
  className = "",
  ...props
}: ComponentProps<"input">) {
  return <input {...props} className={`${CONTROL_CLASS} ${className}`} />;
}

/** The native date picker, in the shared field shape: it submits a `yyyy-mm-dd`. */
export function DateInput({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <input {...props} type="date" className={`${CONTROL_CLASS} ${className}`} />
  );
}

/** The native time picker, in the shared field shape: it submits a `HH:mm`. */
export function TimeInput({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <input {...props} type="time" className={`${CONTROL_CLASS} ${className}`} />
  );
}

/** A multi-line field, at least four lines tall. */
export function TextArea({
  className = "",
  ...props
}: ComponentProps<"textarea">) {
  return (
    <textarea {...props} className={`${CONTROL_CLASS} min-h-24 ${className}`} />
  );
}

/**
 * The search box: the same field with a visually hidden label, so the input keeps a name without
 * painting one. The visible placeholder stays a hint, never the label.
 */
export function SearchField({
  id,
  label,
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "id" | "type"> & {
  id: string;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        {...props}
        id={id}
        type="search"
        className={`${CONTROL_CLASS} ${className}`}
      />
    </div>
  );
}
