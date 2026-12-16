"use client";

import { useParams } from "next/navigation";
import { useFormStatus } from "react-dom";
import { logoutSubmit } from "@/lib/auth/actions";
import { useT } from "@/lib/i18n/useT";

/** The submit action of the account menu, with the pending label of the app's copy. */
function LogoutMenuItem() {
  const { pending } = useFormStatus();
  const { t } = useT("app");

  return (
    <button
      type="submit"
      role="menuitem"
      disabled={pending}
      className="flex min-h-11 w-full cursor-pointer items-center rounded-field px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-green-soft hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:cursor-not-allowed disabled:opacity-50"
    >
      {t(pending ? "logout.wait" : "logout.text")}
    </button>
  );
}

/** The logout entry of the header account menu; the locale of the page travels with the form. */
export default function Logout() {
  const params = useParams<{ lng?: string }>();

  return (
    <form action={logoutSubmit}>
      <input type="hidden" name="lng" value={params?.lng ?? "es"} />
      <LogoutMenuItem />
    </form>
  );
}
