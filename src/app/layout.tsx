import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { NextIntlClientProvider, useLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { RequestTimeMarker } from "@/components/request-time-marker";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegistrar } from "@/features/pwa/service-worker-registrar";
import { PWA_COLORS, pwaIconUrl } from "@/lib/pwa";
import { getAppName, getPwaIconVersion } from "@/server/services/settings.service";

import "./globals.css";

/** Montserrat per titoli e numeri grandi, Inter per tutto il resto (--font-heading, --font-body). */
const montserrat = Montserrat({
  variable: "--font-montserrat",
  weight: ["600", "700", "800"],
  subsets: ["latin"],
  display: "swap",
});
const inter = Inter({
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [t, appName, iconVersion] = await Promise.all([
    getTranslations("meta"),
    getAppName(),
    getPwaIconVersion(),
  ]);
  return {
    title: { default: appName, template: t("titleTemplate", { appName }) },
    description: t("description"),
    applicationName: appName,
    // App installabile (NF-02): icona e nome sulla schermata Home di iPhone e iPad.
    appleWebApp: { capable: true, title: appName, statusBarStyle: "default" },
    icons: { apple: pwaIconUrl("apple", iconVersion) },
  };
}

export const viewport: Viewport = {
  themeColor: PWA_COLORS.theme,
  // Con la tastiera aperta 100dvh si accorcia (Chrome su Android): il campo della chat resta
  // visibile. Su iPhone lo sposta useMobileViewport.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const locale = useLocale();
  return (
    <html lang={locale} className={`${montserrat.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Testi, lingua, fuso e formati per i Client Component: da src/i18n/request.ts. */}
        <NextIntlClientProvider>
          {children}
          <Toaster />
          <ServiceWorkerRegistrar />
          <RequestTimeMarker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
