import type { Metadata } from "next";
import "../globals.css";
import dotenv from "dotenv";
import { Suspense } from "react";
import BandLoader from "@/component/ui/band-loader";
import I18nProvider from "@/lib/i18n/I18nProvider";
import { languages } from "@/lib/i18n/setting";

export const metadata: Metadata = {
  title: "Banda de Música Virgen del Castillo de Lebrija · Inventario",
  description:
    "Inventario de instrumentos y uniformes de la Banda de Música Virgen del Castillo de Lebrija.",
};

export function generateStaticParams() {
  return languages.map((lng) => ({ lng }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ lng: string }>;
}>) {
  dotenv.config();

  const { lng } = await params;

  return (
    <html lang={lng}>
      <body className="subpixel-antialiased">
        {/* The provider is not mounted yet inside its own fallback, so this one carries no copy. */}
        <Suspense fallback={<LoadingFallback />}>
          <I18nProvider lng={lng}>{children}</I18nProvider>
        </Suspense>
      </body>
    </html>
  );
}

/** Centred crest for the instant the language instance takes to resolve. */
function LoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <BandLoader />
    </div>
  );
}
