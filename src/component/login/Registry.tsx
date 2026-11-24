"use client";

import { useParams } from "next/navigation";
import { useActionState } from "react";
import { registrySubmit } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { useT } from "@/lib/i18n/useT";
import Button from "./Button";
import { TextField } from "./Input";

export default function Registry() {
  const { t } = useT("auth");
  const params = useParams<{ lng?: string }>();
  const [state, formAction, pending] = useActionState(
    registrySubmit,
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
        autoComplete={"new-password"}
        name={"password"}
        leadingIcon={"/icons/lock_24dp.svg"}
        trailingIcon={"/icons/visibility_off_24dp.svg"}
        trailingOffIcon={"/icons/visibility_24dp.svg"}
        type={"password"}
      />
      <TextField
        label={t("registry.username")}
        autoComplete={"given-name"}
        name={"username"}
        type={"text"}
      />
      <TextField
        label={t("registry.surnames")}
        autoComplete={"family-name"}
        name={"surnames"}
        type={"text"}
      />
      <TextField
        label={t("registry.phone")}
        autoComplete={"tel"}
        name={"phone"}
        type={"tel"}
      />
      <TextField
        label={t("registry.invitationToken")}
        autoComplete={"off"}
        name={"invitationToken"}
        leadingIcon={"/icons/key_24dp.svg"}
        type={"text"}
      />
      <div className={"w-full flex flex-col gap-1"}>
        <TextField
          label={t("registry.playedInstrumentTypes")}
          autoComplete={"off"}
          name={"playedInstrumentTypeIds"}
          leadingIcon={"/icons/music_note_24dp.svg"}
          type={"text"}
        />
        <p className={"text-xs text-gray-500"}>
          {t("registry.playedInstrumentTypesHint")}
        </p>
      </div>
      {state.status === "error" && (
        <p role="alert" className={"w-full text-sm text-red-400 text-center"}>
          {t(`registry.error.${state.code ?? "unknown"}`)}
        </p>
      )}
      <Button
        label={t(pending ? "registry.button.wait" : "registry.button.text")}
        props={{ type: "submit", disabled: pending }}
      />
    </form>
  );
}
