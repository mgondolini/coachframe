import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";

import { formats, TIME_ZONE } from "@/i18n/config";

import messages from "../../messages/it.json";

/** Render dei componenti con i testi italiani, come nell'app. */
export function renderWithIntl(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="it" timeZone={TIME_ZONE} formats={formats} messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}
