import enBundle from "../../../public/locales/en/i18n.json";
import esBundle from "../../../public/locales/es/i18n.json";
import { defaultLanguage, languages } from "./locales";

export { languages };

export const fallbackLng = "en";

export const defaultNS = "app";

export { defaultLanguage };

/**
 * All copy lives in `public/locales`: each language file carries the dashboard strings under its
 * own `dashboard` key, so every component keeps using one namespace.
 */
const resources = {
  en: {
    app: enBundle,
  },
  es: {
    app: esBundle,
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
    // React escapes what it renders, so escaping the interpolated values here only leaks entities:
    // a date travelled as `12&#x2F;12&#x2F;2026` and a name with an apostrophe as `&#x27;`.
    interpolation: { escapeValue: false },
    react: { useSuspense: true },
    resources,
  };
}
