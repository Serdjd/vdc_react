import enAuth from "../../../public/locales/en/auth.json";
import esAuth from "../../../public/locales/es/auth.json";

export const languages = ['en', 'es'] as const;

export const fallbackLng = 'en';

export const defaultNS = 'auth';

const resources = {
    en: {
        auth: enAuth
    },
    es: {
        auth: esAuth
    }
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
        resources
    };
}