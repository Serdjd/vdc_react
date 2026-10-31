"use client";

import { useT } from "@/lib/i18n/useT";
import React, { useState } from "react";
import { useFormStatus } from "react-dom";
import { signupSubmit } from "@/component/login/action";
import { useAuthStore } from "@/store/authStore";
import Button from "./Button";
import { TextField } from "./Input";
import { useParams, useRouter } from "next/navigation";

function RegistryButton({ t }: { t: (k: string) => string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      label={t(pending ? "registry.button.wait" : "registry.button.text")}
      props={{ type: "submit", disabled: pending }}
    />
  );
}

function RegistryForm({
  onAction,
  children,
}: {
  onAction: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
}) {
  const { t } = useT("auth");
  return (
    <form action={onAction} className="w-96 flex flex-col gap-6 p-8 items-center">
      <TextField
        label={t("registry.name")}
        autoComplete="name"
        name="name"
        leadingIcon="/icons/music_note_24dp.svg"
        type="text"
      />
      <TextField
        label={t("login.email")}
        autoComplete="email"
        name="email"
        leadingIcon="/icons/mail_24dp.svg"
        type="email"
      />
      <TextField
        label={t("login.password")}
        autoComplete="new-password"
        name="password"
        leadingIcon="/icons/lock_24dp.svg"
        trailingIcon="/icons/visibility_off_24dp.svg"
        trailingOffIcon="/icons/visibility_24dp.svg"
        type="password"
      />
      {children}
    </form>
  );
}

export default function Registry() {
  const { t } = useT("auth");
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const lng = params?.lng ?? "es";
  const setUser = useAuthStore((s) => s.setUser);
  const [error, setError] = useState<string | null>(null);

  async function handleRegistry(formData: FormData) {
    setError(null);
    try {
      const { user } = await signupSubmit(formData);
      setUser(user);
      router.push(`/${lng}/dashboard`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al registrarse.");
    }
  }

  return (
    <RegistryForm onAction={handleRegistry}>
      {error && (
        <p role="alert" className="text-danger text-xs text-center -mt-2 w-full">
          {error}
        </p>
      )}
      <RegistryButton t={t} />
    </RegistryForm>
  );
}
