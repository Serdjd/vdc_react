import { type RenderResult, render } from "@testing-library/react";
import { createInstance } from "i18next";
import type { ReactElement, ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { getOptions } from "@/lib/i18n/setting";

/**
 * A Spanish instance for the components that read copy through `useT`.
 *
 * The app's own options are reused, so a test notices the same missing key the page would, and
 * suspense is turned off because a test renders synchronously instead of behind `I18nProvider`.
 */
export const i18n = createInstance();

export const i18nReady = i18n.use(initReactI18next).init({
  ...getOptions("es"),
  react: { useSuspense: false },
});

export function I18nWrapper({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

/** `render`, with the translation provider the dashboard components expect. */
export function renderWithI18n(ui: ReactElement): RenderResult {
  return render(ui, { wrapper: I18nWrapper });
}
