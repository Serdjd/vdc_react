"use client";

import { createInstance, type i18n as I18nInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { getOptions } from "./setting";

/**
 * One initialized instance per language.
 *
 * A single shared instance would have to be switched with `changeLanguage`, which updates every
 * subscriber and therefore must not happen during a render; and on the server the module is shared
 * by several requests, so one instance would carry the language of whichever request came last.
 * Instances are created with their own language and never switched.
 */
const instances: Record<string, Promise<I18nInstance>> = {};

export function initI18nClient(lng: string): Promise<I18nInstance> {
  if (!instances[lng]) {
    const instance = createInstance();
    instances[lng] = instance
      .use(initReactI18next)
      .init(getOptions(lng))
      .then(() => instance);
  }

  return instances[lng] as Promise<I18nInstance>;
}
