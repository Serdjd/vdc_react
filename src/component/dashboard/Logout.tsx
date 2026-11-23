"use client";

import { useParams } from "next/navigation";
import { useFormStatus } from "react-dom";
import { logoutSubmit } from "@/lib/auth/actions";
import { useT } from "@/lib/i18n/useT";

function LogoutButton() {
  const { pending } = useFormStatus();
  const { t } = useT("auth");

  return (
    <button
      type="submit"
      disabled={pending}
      className={
        "text-sm font-extralight text-[#94A3B8] hover:text-[#137FEC] underline cursor-pointer disabled:opacity-50"
      }
    >
      {t(pending ? "logout.wait" : "logout.text")}
    </button>
  );
}

export default function Logout() {
  const params = useParams<{ lng?: string }>();

  return (
    <form action={logoutSubmit}>
      <input type="hidden" name="lng" value={params?.lng ?? "es"} />
      <LogoutButton />
    </form>
  );
}
