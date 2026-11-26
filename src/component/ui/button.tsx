"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

/**
 * The one button of the product (S8).
 *
 * `tint` is the secondary action the forms share (a green wash, green label), `solid` the single
 * primary action, `danger` a rejection. The pending state is painted by `SubmitButton` through
 * `useFormStatus`, so no view has to remember to disable itself while its form is in flight.
 *
 * The pending label is a prop rather than a translation inside the primitive: the views keep
 * owning their i18n keys.
 */
export type ButtonVariant = "tint" | "solid" | "danger";

const VARIANTS: Record<ButtonVariant, string> = {
  tint: "bg-green/10 text-green enabled:hover:bg-green/20",
  solid: "bg-green text-white enabled:hover:bg-green/90",
  danger: "border border-danger/40 text-danger enabled:hover:bg-danger/10",
};

const BASE = [
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-field px-3 py-2",
  "text-sm font-medium transition-colors",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green",
  "disabled:cursor-not-allowed disabled:opacity-40",
].join(" ");

/** A plain button; pass `type` explicitly, since a button inside a form submits by default. */
export function Button({
  variant = "tint",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={`${BASE} ${VARIANTS[variant]} ${className}`}
    />
  );
}

/** The submit action of a form: it shows the pending label and disables itself while submitting. */
export function SubmitButton({
  label,
  pendingLabel,
  variant = "tint",
  disabled = false,
  className = "",
  title,
}: {
  label: string;
  pendingLabel: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant}
      disabled={disabled || pending}
      title={title}
      className={className}
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}

/** The solid primary action. */
export function ActionButton({
  className = "",
  ...props
}: ComponentProps<"button">) {
  return <Button variant="solid" {...props} className={className} />;
}

/** A submit action that rejects or removes: same pending behaviour, danger colour. */
export function DangerButton({
  ...props
}: Omit<ComponentProps<typeof SubmitButton>, "variant">) {
  return <SubmitButton variant="danger" {...props} />;
}
