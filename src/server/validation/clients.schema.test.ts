import { describe, expect, it } from "vitest";

import { newClientSchema } from "./clients.schema";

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
