"use client";

import { useTranslation } from "react-i18next";

export function useT(ns = "auth") {
  return useTranslation(ns);
}
