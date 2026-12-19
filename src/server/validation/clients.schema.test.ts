import { describe, expect, it } from "vitest";

import { clientDetailsSchema, newClientSchema } from "./clients.schema";

const valid = {
  firstName: " Giulia ",
  lastName: "Bianchi",
  phone: "333 123 4567",
  email: " Giulia.Bianchi@Esempio.IT ",
};

describe("newClientSchema", () => {
  it("normalizza cellulare ed email", () => {
    const parsed = newClientSchema.parse(valid);
    expect(parsed).toMatchObject({
      firstName: "Giulia",
      lastName: "Bianchi",
      phone: "+393331234567",
      email: "giulia.bianchi@esempio.it",
    });
  });

  it.each(["firstName", "lastName", "phone", "email"] as const)("richiede %s", (field) => {
    const result = newClientSchema.safeParse({ ...valid, [field]: "  " });
    expect(result.success).toBe(false);
  });

  it("rifiuta un'email incompleta", () => {
    expect(newClientSchema.safeParse({ ...valid, email: "giulia@" }).success).toBe(false);
  });
});

describe("clientDetailsSchema", () => {
  const base = {
    clientId: "11111111-1111-4111-8111-111111111111",
    firstName: "Giulia",
    lastName: "Rossi",
    phone: "333 123 4567",
    email: "giulia@esempio.it",
  };

  it("accetta una data di nascita vuota o valida", () => {
    expect(clientDetailsSchema.parse({ ...base, birthDate: "" }).birthDate).toBeNull();
    expect(clientDetailsSchema.parse({ ...base, birthDate: null }).birthDate).toBeNull();
    expect(clientDetailsSchema.parse({ ...base, birthDate: "1988-03-14" }).birthDate).toBe(
      "1988-03-14",
    );
  });

  it("rifiuta date impossibili, future o troppo vecchie", () => {
    for (const birthDate of ["1988-02-30", "2999-01-01", "1899-12-31", "14/03/1988"]) {
      expect(clientDetailsSchema.safeParse({ ...base, birthDate }).success).toBe(false);
    }
  });
});
