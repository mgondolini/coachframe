import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { NextIntlClientProvider, useLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { Toaster } from "@/components/ui/sonner";
import { getAppName } from "@/server/services/settings.service";

import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [t, appName] = await Promise.all([getTranslations("meta"), getAppName()]);
  return {
    title: { default: appName, template: t("titleTemplate", { appName }) },
    description: t("description"),
  };
}

/**
 * Il titolo delle pagine usa il nome dell'app salvato nel database (A-17): si legge a ogni
 * richiesta, così un cambio si vede subito e la build non dipende dal database. Questo
 * segnaposto vuoto dice a Next.js che la parte dinamica è voluta; il resto della pagina
 * resta prerenderizzato.
 */
async function RequestTimeMarker() {
  await connection();
  return null;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const locale = useLocale();
  return (
    <html lang={locale} className={`${outfit.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Testi, lingua, fuso e formati per i Client Component: da src/i18n/request.ts. */}
        <NextIntlClientProvider>
          {children}
          <Toaster />
          <Suspense fallback={null}>
            <RequestTimeMarker />
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
