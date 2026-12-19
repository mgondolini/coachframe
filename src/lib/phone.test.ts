import { describe, expect, it } from "vitest";

import { displayClientStatus } from "./clients";
import { formatPhone, inviteMessage, normalizePhone, whatsAppUrl } from "./phone";

describe("normalizePhone", () => {
  it.each([
    ["333 123 4567", "+393331234567"],
    ["3331234567", "+393331234567"],
    ["+39 333 123 4567", "+393331234567"],
    ["0039 333-123-4567", "+393331234567"],
    ["+41 79 123 45 67", "+41791234567"],
    ["(+39) 333.123.4567", "+393331234567"],
  ])("%s diventa %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "abc", "06 1234567", "333", "+0 123 456 789", "333 123 4567 ext 2"])(
    "rifiuta %s",
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );
});

describe("messaggio e link WhatsApp", () => {
  it("formatta i numeri italiani", () => {
    expect(formatPhone("+393331234567")).toBe("+39 333 123 4567");
    expect(formatPhone("+41791234567")).toBe("+41791234567");
  });

  it("scrive il messaggio dell'invito", () => {
    expect(inviteMessage("Lucia", "Coachframe", "https://x.it/invito/abc")).toBe(
      "Ciao Lucia, ecco il tuo link personale per entrare in Coachframe: https://x.it/invito/abc",
    );
  });

  it("crea il link wa.me con solo le cifre e il testo codificato", () => {
    expect(whatsAppUrl("+393331234567", "Ciao Lucia: https://x.it/a?b=1&c")).toBe(
      "https://wa.me/393331234567?text=Ciao%20Lucia%3A%20https%3A%2F%2Fx.it%2Fa%3Fb%3D1%26c",
    );
  });
});

describe("displayClientStatus", () => {
  const now = new Date("2026-12-19T12:00:00Z");

  it("con l'invito ancora valido è Invito inviato", () => {
    expect(displayClientStatus("invited", "2026-12-20T00:00:00Z", now)).toBe("invited");
  });

  it("con l'invito scaduto è Invito scaduto", () => {
    expect(displayClientStatus("invited", "2026-12-19T12:00:00Z", now)).toBe("expired");
  });

  it("gli altri stati restano come sono", () => {
    expect(displayClientStatus("to_invite", null, now)).toBe("to_invite");
    expect(displayClientStatus("active", "2026-01-01T00:00:00Z", now)).toBe("active");
    expect(displayClientStatus("disabled", null, now)).toBe("disabled");
  });
});
