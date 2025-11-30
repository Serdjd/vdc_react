'use client'

import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { getOptions } from "./setting";

const promiseCache: Record<string, Promise<any>> = {};

export function initI18nClient(lng: string) {
    if (!promiseCache[lng]) {
        promiseCache[lng] = i18next
            .use(initReactI18next)
            .init({
                ...getOptions(lng),
            });
    }

    i18next.changeLanguage(lng);

    return promiseCache[lng];
}