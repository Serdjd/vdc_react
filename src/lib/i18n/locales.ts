/**
 * Locales supported by the app.
 *
 * Kept free of locale imports so the Edge middleware can share the same list as the i18n setup.
 */
export const languages = ["en", "es"] as const;

export type Language = (typeof languages)[number];

export const defaultLanguage: Language = "es";
