import enAuth from "../../../public/locales/en/auth.json";
import esAuth from "../../../public/locales/es/auth.json";
import { defaultLanguage, languages } from "./locales";

export { languages };

export const fallbackLng = "en";

export const defaultNS = "auth";

export { defaultLanguage };

const resources = {
  en: {
    auth: enAuth,
  },
  es: {
    auth: esAuth,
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
