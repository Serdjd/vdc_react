import { redirect } from "next/navigation";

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

  redirect(
    `/${lng}/registry${token ? `?token=${encodeURIComponent(token)}` : ""}`,
  );
}
