import { staffPhoneSchema } from "./profile.schema";
import { describe, expect, it } from "vitest";

import { addClientSchema, clientDetailsSchema } from "./clients.schema";

const valid = {
  firstName: " Giulia ",
  lastName: "Bianchi",
  phone: "333 123 4567",
  email: " Giulia.Bianchi@Esempio.IT ",
};

describe("addClientSchema", () => {
  it("normalizza nomi, cellulare ed email", () => {
    expect(addClientSchema.parse(valid)).toEqual({
      firstName: "Giulia",
      lastName: "Bianchi",
      phone: "+393331234567",
      email: "giulia.bianchi@esempio.it",
    });
  });

  it("accetta l'email vuota: diventa null", () => {
    expect(addClientSchema.parse({ ...valid, email: "   " }).email).toBeNull();
  });

  it("riaccetta il valore già trasformato dal form (email null)", () => {
    const fromForm = addClientSchema.parse({ ...valid, email: "" });
    expect(addClientSchema.parse(fromForm)).toEqual(fromForm);
  });

  it("accetta prefisso, spazi e trattini nel cellulare", () => {
    expect(addClientSchema.parse({ ...valid, phone: "+39 333-123-4567" }).phone).toBe(
      "+393331234567",
    );
    expect(addClientSchema.parse({ ...valid, phone: "+41 79 123 45 67" }).phone).toBe(
      "+41791234567",
    );
  });

  it.each([
    ["firstName", "  ", "validation.firstNameRequired"],
    ["lastName", "", "validation.lastNameRequired"],
    ["firstName", "a".repeat(51), "validation.nameTooLong"],
    ["lastName", "b".repeat(51), "validation.nameTooLong"],
    ["phone", "", "validation.phoneRequired"],
    ["phone", "06 1234567", "validation.phoneInvalid"],
    ["email", "giulia@", "validation.emailInvalid"],
    ["email", `${"a".repeat(250)}@x.it`, "validation.emailTooLong"],
  ] as const)("%s = %j dà %s", (field, value, code) => {
    const result = addClientSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(code);
  });

  it("accetta nome e cognome di 50 caratteri", () => {
    const name = "a".repeat(50);
    expect(addClientSchema.safeParse({ ...valid, firstName: name, lastName: name }).success).toBe(
      true,
    );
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

describe("staffPhoneSchema", () => {
  it("vuoto o null tolgono il cellulare, altrimenti lo normalizza", () => {
    expect(staffPhoneSchema.parse({ phone: "  " })).toEqual({ phone: null });
    expect(staffPhoneSchema.parse({ phone: null })).toEqual({ phone: null });
    expect(staffPhoneSchema.parse({ phone: "333 123 4567" })).toEqual({ phone: "+393331234567" });
    expect(staffPhoneSchema.safeParse({ phone: "12" }).success).toBe(false);
  });
});
