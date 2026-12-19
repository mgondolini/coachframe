// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  generateInviteToken,
  getInviteState,
  hashInviteToken,
  inviteExpiresAt,
  isWellFormedInviteToken,
} from "./invites";

describe("token dell'invito", () => {
  it("è lungo 43 caratteri e sicuro in un URL", () => {
    const token = generateInviteToken();
    expect(token).toHaveLength(43);
    expect(isWellFormedInviteToken(token)).toBe(true);
    expect(encodeURIComponent(token)).toBe(token);
  });

  it("è diverso ogni volta", () => {
    const tokens = new Set(Array.from({ length: 200 }, generateInviteToken));
    expect(tokens.size).toBe(200);
  });

  it("rifiuta token malformati", () => {
    expect(isWellFormedInviteToken("")).toBe(false);
    expect(isWellFormedInviteToken("abc")).toBe(false);
    expect(isWellFormedInviteToken(`${"a".repeat(42)}!`)).toBe(false);
    expect(isWellFormedInviteToken("a".repeat(44))).toBe(false);
  });

  it("si salva come hash SHA-256: 64 caratteri esadecimali, sempre uguale", () => {
    const token = generateInviteToken();
    const hash = hashInviteToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });

  it("token diversi danno hash diversi", () => {
    expect(hashInviteToken("a".repeat(43))).not.toBe(hashInviteToken("b".repeat(43)));
  });

  it("ha l'hash SHA-256 atteso", () => {
    expect(hashInviteToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("scadenza dell'invito", () => {
  const sentAt = new Date("2026-12-01T10:00:00Z");

  it("scade 14 giorni dopo l'invio", () => {
    expect(inviteExpiresAt(sentAt).toISOString()).toBe("2026-12-15T10:00:00.000Z");
  });

  it("è valido fino a un istante prima della scadenza", () => {
    const expiresAt = inviteExpiresAt(sentAt);
    const invite = { expiresAt, usedAt: null, revokedAt: null };
    expect(getInviteState(invite, sentAt)).toBe("valid");
    expect(getInviteState(invite, new Date(expiresAt.getTime() - 1))).toBe("valid");
  });

  it("alla scadenza e dopo è scaduto", () => {
    const expiresAt = inviteExpiresAt(sentAt);
    const invite = { expiresAt, usedAt: null, revokedAt: null };
    expect(getInviteState(invite, expiresAt)).toBe("expired");
    expect(getInviteState(invite, new Date("2027-01-01T00:00:00Z"))).toBe("expired");
  });

  it("accetta le date come stringhe del database", () => {
    const invite = { expiresAt: "2026-12-15T10:00:00+00:00", usedAt: null, revokedAt: null };
    expect(getInviteState(invite, new Date("2026-12-10T00:00:00Z"))).toBe("valid");
  });

  it("usato o annullato conta più della scadenza", () => {
    const expiresAt = inviteExpiresAt(sentAt);
    expect(getInviteState({ expiresAt, usedAt: sentAt, revokedAt: null }, sentAt)).toBe("used");
    expect(getInviteState({ expiresAt, usedAt: null, revokedAt: sentAt }, sentAt)).toBe("revoked");
  });
});
