"use client";

import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { getOptions } from "./setting";

const promiseCache: Record<string, Promise<unknown>> = {};

export function initI18nClient(lng: string) {
  if (!promiseCache[lng]) {
    promiseCache[lng] = i18next
      .use(initReactI18next)
      .init({ ...getOptions(lng) });
  }
  // ⚠️ Do NOT call changeLanguage here — causes setState-during-render warning.
  // Language switching is handled via useEffect in I18nProvider.
  return promiseCache[lng];
}
