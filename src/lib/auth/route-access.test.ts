import { describe, expect, it } from "vitest";

import { decideRoute, resolvePostLoginPath, type Visitor } from "./route-access";

const anonymous: Visitor = { kind: "anonymous" };
const admin: Visitor = { kind: "user", role: "admin", status: "active" };
const coach: Visitor = { kind: "user", role: "coach", status: "active" };
const client: Visitor = { kind: "user", role: "client", status: "active" };
const disabledClient: Visitor = { kind: "user", role: "client", status: "disabled" };
const noProfile: Visitor = { kind: "no-profile" };

describe("decideRoute: chi non è loggato", () => {
  it("dalla radice va al login", () => {
    expect(decideRoute("/", "", anonymous)).toEqual({ type: "redirect", to: "/login" });
  });

  it("da /admin va al login, ricordando dove voleva andare", () => {
    expect(decideRoute("/admin", "", anonymous)).toEqual({
      type: "redirect",
      to: "/login?next=%2Fadmin",
    });
  });

  it("da una pagina dell'area cliente va al login con anche la query", () => {
    expect(decideRoute("/app/video", "?m=1", anonymous)).toEqual({
      type: "redirect",
      to: "/login?next=%2Fapp%2Fvideo%3Fm%3D1",
    });
  });

  it("vede login e recupero password", () => {
    expect(decideRoute("/login", "", anonymous)).toEqual({ type: "next" });
    expect(decideRoute("/recupera-password", "", anonymous)).toEqual({ type: "next" });
  });

  it("non può reimpostare la password senza il link dell'email", () => {
    expect(decideRoute("/reimposta-password", "", anonymous)).toMatchObject({
      type: "redirect",
      to: expect.stringMatching(/^\/login/),
    });
  });

  it("apre il link di invito senza login, anche da loggato", () => {
    expect(decideRoute("/invito/abc", "", anonymous)).toEqual({ type: "next" });
    expect(decideRoute("/invito/abc", "", client)).toEqual({ type: "next" });
  });

  it("passa sui percorsi aperti: callback di auth, API, catalogo", () => {
    expect(decideRoute("/auth/confirm", "?token_hash=x", anonymous)).toEqual({ type: "next" });
    expect(decideRoute("/api/health", "", anonymous)).toEqual({ type: "next" });
    expect(decideRoute("/dev/ui", "", anonymous)).toEqual({ type: "next" });
  });

  it("apre a tutti privacy, manifest, service worker e icone dell'app", () => {
    for (const path of ["/privacy", "/manifest.webmanifest", "/sw.js", "/icona/192"]) {
      expect(decideRoute(path, "", anonymous)).toEqual({ type: "next" });
      expect(decideRoute(path, "", client)).toEqual({ type: "next" });
    }
    expect(decideRoute("/privacy/altro", "", anonymous)).toEqual({
      type: "redirect",
      to: "/login?next=%2Fprivacy%2Faltro",
    });
  });
});

describe("decideRoute: admin e coach", () => {
  it.each([admin, coach])("dalla radice e dal login vanno in Clienti (%o)", (visitor) => {
    expect(decideRoute("/", "", visitor)).toEqual({ type: "redirect", to: "/admin/clienti" });
    expect(decideRoute("/login", "", visitor)).toEqual({ type: "redirect", to: "/admin/clienti" });
  });

  it.each([admin, coach])("aprono l'area admin (%o)", (visitor) => {
    expect(decideRoute("/admin/clienti", "", visitor)).toEqual({ type: "next" });
    expect(decideRoute("/admin/video", "", visitor)).toEqual({ type: "next" });
  });

  it.each(["/admin", "/admin/"])("da %s vanno in Clienti: l'area non ha una home", (path) => {
    expect(decideRoute(path, "", admin)).toEqual({ type: "redirect", to: "/admin/clienti" });
    expect(decideRoute(path, "", coach)).toEqual({ type: "redirect", to: "/admin/clienti" });
  });

  it.each([admin, coach])("dall'area cliente tornano in Clienti (%o)", (visitor) => {
    expect(decideRoute("/app", "", visitor)).toEqual({ type: "redirect", to: "/admin/clienti" });
  });
});

describe("decideRoute: cliente", () => {
  it("dalla radice e dal login va nella bacheca", () => {
    expect(decideRoute("/", "", client)).toEqual({ type: "redirect", to: "/app/bacheca" });
    expect(decideRoute("/login", "", client)).toEqual({ type: "redirect", to: "/app/bacheca" });
  });

  it("apre l'area cliente", () => {
    expect(decideRoute("/app", "", client)).toEqual({ type: "next" });
  });

  it.each(["/admin", "/admin/", "/admin/clienti", "/admin/team?x=1"])(
    "non apre l'area admin scrivendo l'indirizzo %s",
    (path) => {
      expect(decideRoute(path, "", client)).toEqual({ type: "redirect", to: "/app/bacheca" });
    },
  );

  it("non scambia /administrator o /application per le aree", () => {
    expect(decideRoute("/administrator", "", client)).toEqual({ type: "next" });
    expect(decideRoute("/application", "", admin)).toEqual({ type: "next" });
  });

  it("può reimpostare la password con la sessione del link", () => {
    expect(decideRoute("/reimposta-password", "", client)).toEqual({ type: "next" });
  });
});

describe("decideRoute: account disattivato o senza profilo", () => {
  it.each([disabledClient, noProfile])("viene disconnesso e mandato al login (%o)", (visitor) => {
    expect(decideRoute("/app", "", visitor)).toEqual({
      type: "redirect",
      to: "/login?errore=account-disattivato",
      signOut: true,
    });
  });

  it("sulla pagina di login resta lì, ma senza sessione", () => {
    expect(decideRoute("/login", "?errore=account-disattivato", disabledClient)).toEqual({
      type: "next",
      signOut: true,
    });
  });

  it("anche un admin disattivato non entra", () => {
    const disabledAdmin: Visitor = { kind: "user", role: "admin", status: "disabled" };
    expect(decideRoute("/admin", "", disabledAdmin)).toMatchObject({ signOut: true });
  });
});

describe("resolvePostLoginPath", () => {
  it("senza next porta alla home del ruolo", () => {
    expect(resolvePostLoginPath("admin", null)).toBe("/admin/clienti");
    expect(resolvePostLoginPath("coach", undefined)).toBe("/admin/clienti");
    expect(resolvePostLoginPath("client", "")).toBe("/app/bacheca");
  });

  it("rispetta next se il ruolo può aprirlo", () => {
    expect(resolvePostLoginPath("admin", "/admin/clienti")).toBe("/admin/clienti");
    expect(resolvePostLoginPath("client", "/app/video?m=1")).toBe("/app/video?m=1");
  });

  it.each(["/admin", "/admin/", "/admin?x=1"])("da next %s porta a Clienti", (next) => {
    expect(resolvePostLoginPath("admin", next)).toBe("/admin/clienti");
  });

  it("ignora next se il ruolo non può aprirlo", () => {
    expect(resolvePostLoginPath("client", "/admin")).toBe("/app/bacheca");
    expect(resolvePostLoginPath("coach", "/app")).toBe("/admin/clienti");
  });

  it.each(["https://esempio.com", "//esempio.com", "/\\esempio.com", "/login", "/"])(
    "non segue next pericolosi o inutili: %s",
    (next) => {
      expect(resolvePostLoginPath("admin", next)).toBe("/admin/clienti");
    },
  );
});
