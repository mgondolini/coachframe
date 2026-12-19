import type messages from "../../messages/it.json";
import type { formats, Locale } from "@/i18n/config";

// Chiavi dei testi tipizzate: una chiave mancante o sbagliata blocca il typecheck.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
    Formats: typeof formats;
  }
}
