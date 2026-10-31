"use client";

import { ReactNode, use, useEffect } from "react";
import i18next from "i18next";
import { initI18nClient } from "./client";

export default function I18nProvider({
  children,
  lng,
}: {
  children: ReactNode;
  lng: string;
}) {
  use(initI18nClient(lng));

  // Change language outside of render to avoid setState-during-render warning
  useEffect(() => {
    if (i18next.language !== lng) {
      i18next.changeLanguage(lng);
    }
  }, [lng]);

  return <>{children}</>;
}
