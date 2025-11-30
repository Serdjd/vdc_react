"use client"

import { ReactNode, use } from "react";
import { initI18nClient } from "./client";

export default function I18nProvider({
    children,
    lng,
}: {
    children: ReactNode;
    lng: string;
}) {
    use(initI18nClient(lng))

    return <>{children}</>;
}