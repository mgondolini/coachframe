import { describe, expect, it } from "vitest";

import { notificationHref } from "./notifications";

const post = "11111111-1111-4111-8111-111111111111";
const comment = "22222222-2222-4222-8222-222222222222";

describe("notificationHref", () => {
  it("completa il link con l'area di chi lo apre", () => {
    expect(notificationHref("/app", `bacheca/post/${post}`)).toBe(`/app/bacheca/post/${post}`);
    expect(notificationHref("/admin", `bacheca/post/${post}?commento=${comment}`)).toBe(
      `/admin/bacheca/post/${post}?commento=${comment}`,
    );
  });

  it("scarta i link sconosciuti", () => {
    expect(notificationHref("/app", "https://esempio.it")).toBeNull();
    expect(notificationHref("/app", `bacheca/post/${post}/../../x`)).toBeNull();
  });
});
