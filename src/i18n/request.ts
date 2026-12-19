import { getRequestConfig } from "next-intl/server";

import { DEFAULT_LOCALE, formats, TIME_ZONE } from "./config";

/**
 * Configurazione di next-intl per ogni richiesta. Senza lingua negli indirizzi: per ora
 * c'è solo l'italiano.
 */
export default getRequestConfig(async () => {
  const locale = DEFAULT_LOCALE;
  return {
    locale,
    timeZone: TIME_ZONE,
    formats,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
