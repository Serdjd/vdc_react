import i18next from "i18next";
import { initReactI18next } from "react-i18next/initReactI18next";
import { getOptions } from "./setting";

export async function initI18nServer(lng: string) {
    const instance = i18next.createInstance();
    await instance
        .use(initReactI18next)
        .init({
            ...getOptions(lng),
        });

    return instance;
}