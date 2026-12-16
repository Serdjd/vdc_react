import { redirect } from "next/navigation";
import { defaultLanguage, type Language, languages } from "@/lib/i18n/locales";

/**
 * The signup route used to live at `/[lng]/register`; the invitation emails the backend sends link
 * `/[lng]/registry?token=`, so the real screen moved there and this path only forwards the token.
 */
export default async function LegacyRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const [{ lng }, query] = await Promise.all([params, searchParams]);
  const rawToken = query.token;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const locale = supportedLanguage(lng);

  redirect(
    `/${locale}/registry${token ? `?token=${encodeURIComponent(token)}` : ""}`,
  );
}

/**
 * The route segment is user-controlled: a crafted value (encoded separators, backslashes, `..`)
 * would make the redirect protocol-relative or external. Only a supported locale is ever
 * interpolated; anything else falls back to the default one.
 */
function supportedLanguage(requested: string): Language {
  return (
    languages.find((language) => language === requested) ?? defaultLanguage
  );
}
