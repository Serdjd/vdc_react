import enAuth from "../../../public/locales/en/auth.json";
import esAuth from "../../../public/locales/es/auth.json";
import { defaultLanguage, languages } from "./locales";
import enDashboard from "./resources/en/dashboard.json";
import esDashboard from "./resources/es/dashboard.json";

export { languages };

export const fallbackLng = "en";

export const defaultNS = "auth";

export { defaultLanguage };

/**
 * Dashboard copy lives beside the i18n setup and is merged into the `auth` bundle, so every
 * component keeps using one namespace.
 */
const resources = {
  en: {
    auth: { ...enAuth, dashboard: enDashboard },
  },
  es: {
    auth: { ...esAuth, dashboard: esDashboard },
  },
};

export function getOptions(lng = fallbackLng, ns = defaultNS) {
  return {
    supportedLngs: languages,
    fallbackLng,
    lng,
    ns,
    defaultNS,
    returnNull: false,
    react: { useSuspense: true },
    resources,
  };
}
