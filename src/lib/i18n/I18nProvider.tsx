"use client";

import { type ReactNode, use } from "react";
import { I18nextProvider } from "react-i18next";
import { initI18nClient } from "./client";

export default function I18nProvider({
  children,
  lng,
}: {
  children: ReactNode;
  lng: string;
}) {
  // The instance for this language is handed to the tree, so no global instance is mutated while
  // rendering and the server render for each language is independent.
  const instance = use(initI18nClient(lng));

  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}
