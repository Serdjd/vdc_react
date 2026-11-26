"use client";

import { useParams } from "next/navigation";
import { useActionState, useId } from "react";
import { SubmitButton } from "@/component/ui/button";
import { ErrorBanner } from "@/component/ui/error-banner";
import { Field, TextInput } from "@/component/ui/field";
import { loginSubmit } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { useT } from "@/lib/i18n/useT";
import { PasswordField } from "./PasswordField";

/**
 * The sign-in form: the shared field, button and banner primitives on the paper tokens (S1).
 *
 * It is one column with no fixed width, so the card that holds it decides the measure and the form
 * still fits a 375 px screen (S2). Every copy string is an i18n key.
 */
export default function Login() {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const emailId = useId();
  const passwordId = useId();
  const [state, formAction] = useActionState(loginSubmit, initialAuthFormState);

  const message =
    state.status === "error"
      ? t(`login.error.${state.code ?? "unknown"}`)
      : null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="lng" value={params?.lng ?? "es"} />

      <Field id={emailId} label={t("login.email")}>
        <TextInput
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </Field>

      <PasswordField
        id={passwordId}
        name="password"
        label={t("login.password")}
        autoComplete="current-password"
      />

      <ErrorBanner message={message} detail={state.detail} />

      <SubmitButton
        label={t("login.button.text")}
        pendingLabel={t("login.button.wait")}
        variant="solid"
        className="w-full"
      />
    </form>
  );
}
