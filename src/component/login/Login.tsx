"use client";

import { useT } from "@/lib/i18n/useT";
import React, { useState } from "react";
import { useFormStatus } from "react-dom";
import { loginSubmit } from "@/component/login/action";
import { useAuthStore } from "@/store/authStore";
import Button from "./Button";
import { TextField } from "./Input";
import { useParams, useRouter } from "next/navigation";

// Extracted outside — no re-create on every Login render
function LoginButton({ t }: { t: (k: string) => string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      label={t(pending ? "login.button.wait" : "login.button.text")}
      props={{ type: "submit", disabled: pending }}
    />
  );
}

function LoginForm({
  onAction,
  children,
}: {
  onAction: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
}) {
  const { t } = useT("auth");
  return (
    <form
      action={onAction}
      className="w-96 flex flex-col gap-6 p-8 items-center"
    >
      <TextField
        label={t("login.email")}
        autoComplete="email"
        name="email"
        leadingIcon="/icons/mail_24dp.svg"
        type="email"
      />
      <TextField
        label={t("login.password")}
        autoComplete="current-password"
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

export default function Login() {
  const { t } = useT("auth");
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const lng = params?.lng ?? "es";
  const setUser = useAuthStore((s) => s.setUser);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(formData: FormData) {
    setError(null);
    try {
      const { user } = await loginSubmit(formData);
      setUser(user);
      router.push(`/${lng}/dashboard`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al iniciar sesión.");
    }
  }

  return (
    <LoginForm onAction={handleLogin}>
      {error && (
        <p role="alert" className="text-danger text-xs text-center -mt-2 w-full">
          {error}
        </p>
      )}
      <LoginButton t={t} />
    </LoginForm>
  );
}
