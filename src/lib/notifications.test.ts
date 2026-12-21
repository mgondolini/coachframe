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

  it("porta alla chat e, solo per lo staff, alle segnalazioni", () => {
    expect(notificationHref("/app", `chat/${post}`)).toBe(`/app/chat/${post}`);
    expect(notificationHref("/admin", "chat/segnalazioni")).toBe("/admin/chat/segnalazioni");
    expect(notificationHref("/app", "chat/segnalazioni")).toBeNull();
  });

  it("scarta i link sconosciuti", () => {
    expect(notificationHref("/app", "https://esempio.it")).toBeNull();
    expect(notificationHref("/app", `bacheca/post/${post}/../../x`)).toBeNull();
    expect(notificationHref("/app", "chat/non-un-id")).toBeNull();
  });
});
