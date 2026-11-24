"use client";

import { useParams } from "next/navigation";
import { useActionState } from "react";
import { loginSubmit } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { useT } from "@/lib/i18n/useT";
import Button from "./Button";
import { TextField } from "./Input";

export default function Login() {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const [state, formAction, pending] = useActionState(
    loginSubmit,
    initialAuthFormState,
  );

  return (
    <form
      action={formAction}
      className={"w-96 flex flex-col gap-6 p-8 items-center"}
    >
      <input type="hidden" name="lng" value={params?.lng ?? "es"} />
      <TextField
        label={t("login.email")}
        autoComplete={"email"}
        name={"email"}
        leadingIcon={"/icons/mail_24dp.svg"}
        type={"email"}
      />
      <TextField
        label={t("login.password")}
        autoComplete={"current-password"}
        name={"password"}
        leadingIcon={"/icons/lock_24dp.svg"}
        trailingIcon={"/icons/visibility_off_24dp.svg"}
        trailingOffIcon={"/icons/visibility_24dp.svg"}
        type={"password"}
      />
      {state.status === "error" && (
        <p role="alert" className={"w-full text-sm text-red-400 text-center"}>
          {t(`login.error.${state.code ?? "unknown"}`)}
        </p>
      )}
      <Button
        label={t(pending ? "login.button.wait" : "login.button.text")}
        props={{ type: "submit", disabled: pending }}
      />
    </form>
  );
}
