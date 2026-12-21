import Registry, {
  type InstrumentTypeOption,
  type SectionOption,
} from "@/component/login/Registry";
import { apiRequest, type CatalogEntryResponse, groups } from "@/lib/api";
import { RENDER_SAFE } from "@/lib/dashboard/reads";

export const dynamic = "force-dynamic";

export default async function RegistryPage({
  params,
  searchParams,
}: {
  params: Promise<{ lng: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const [{ lng }, query] = await Promise.all([params, searchParams]);
  // The invitation link carries its token in `?token=`, so the code is already filled in when the
  // invited person lands on step 1 instead of typing a UUID by hand.
  const rawToken = query.token;
  const initialToken = Array.isArray(rawToken) ? rawToken[0] : rawToken;

  const [instrumentTypes, sections] = await Promise.all([
    instrumentTypeOptions(),
    sectionOptions(),
  ]);

  return (
    <Registry
      lng={lng}
      instrumentTypes={instrumentTypes}
      sections={sections}
      initialToken={initialToken}
    />
  );
}

/**
 * The instruments the signup offers as a real multiple choice (S5).
 *
 * The signup runs before there is a session — the proxy lets `/registry` (and the legacy `/register` redirect) through for a visitor
 * without one — so the read goes without the access token: the authenticated catalog reader would
 * answer `401` for every visitor of this page. `GET /played-instrument-types` carries no security
 * requirement in the spec, and a backend that still refuses it leaves the list empty: the step says
 * so and the account is still created, because `playedInstrumentTypeIds` is optional for
 * `registrySubmit`.
 */
async function instrumentTypeOptions(): Promise<InstrumentTypeOption[]> {
  try {
    const entries = await apiRequest<CatalogEntryResponse[]>(
      "/played-instrument-types",
      { ...RENDER_SAFE, authenticated: false },
    );

    return entries
      .filter((entry) => entry.active)
      .map((entry) => ({ id: entry.id, label: entry.name }));
  } catch (error) {
    console.error(
      "[registry] could not read the played instrument types",
      error,
    );
    return [];
  }
}

/**
 * The active sections the signup offers as an optional choice (S3).
 *
 * The signup runs before there is a session and `GET /groups` is public in the spec, so the read
 * goes without the access token. A backend that cannot answer it leaves the list empty: the
 * section stays optional because an invitation with a group or an existing member already
 * supplies it.
 */
async function sectionOptions(): Promise<SectionOption[]> {
  try {
    const entries = await groups({ ...RENDER_SAFE, authenticated: false });

    return entries
      .filter((entry) => entry.active)
      .map((entry) => ({ id: entry.id, label: entry.name }));
  } catch (error) {
    console.error("[registry] could not read the sections", error);
    return [];
  }
}
