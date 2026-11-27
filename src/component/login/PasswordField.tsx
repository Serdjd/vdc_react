"use client";

import { type Ref, useState } from "react";
import { Field, TextInput } from "@/component/ui/field";
import { useT } from "@/lib/i18n/useT";

/**
 * The password field of the auth screens.
 *
 * It is the shared `Field` + `TextInput` pair (S8) with the one thing a password needs and a plain
 * field does not: a labelled control that reveals what was typed before it is sent. Every other
 * field of the login and the signup is the primitive used directly.
 */
export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  hint,
  error,
  inputRef,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  hint?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const { t } = useT("auth");
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative flex items-center">
        <TextInput
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error ? `${id}-error` : hint ? `${id}-hint` : undefined
          }
          className="w-full pr-20"
        />
        <button
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="text-green absolute right-1 min-h-9 rounded-field px-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green"
        >
          {t(
            visible
              ? "dashboard.login.hidePassword"
              : "dashboard.login.showPassword",
          )}
        </button>
      </div>
    </Field>
  );
}
