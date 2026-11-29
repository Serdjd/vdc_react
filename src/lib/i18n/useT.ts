"use client";

import { useTranslation } from "react-i18next";

export function useT(ns = "app") {
  return useTranslation(ns);
}
