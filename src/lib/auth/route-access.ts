import { ROLE_HOME, STAFF_ROLES, type AccountStatus, type Role } from "@/lib/constants";

/**
 * Regole di accesso alle pagine, usate dal proxy e dopo il login.
 * Funzioni pure: niente Supabase, così si testano da sole.
 */

/** Chi sta facendo la richiesta. */
export type Visitor =
  | { kind: "anonymous" }
  /** Sessione valida ma profilo mancante: si tratta come un account disattivato. */
  | { kind: "no-profile" }
  | { kind: "user"; role: Role; status: AccountStatus };

export type RouteDecision =
  { type: "next"; signOut?: boolean } | { type: "redirect"; to: string; signOut?: boolean };

export const LOGIN_PATH = "/login";
export const DISABLED_ERROR = "account-disattivato";

/** Pagine per chi non è loggato: chi è già dentro torna alla sua area. */
const GUEST_PATHS = ["/login", "/recupera-password"];

/**
 * Percorsi che il proxy non tocca: callback di auth, invito (lo protegge il token), API,
 * catalogo dei componenti e icone dell'app.
 */
const OPEN_PREFIXES = ["/auth/", "/invito/", "/api/", "/dev/", "/_next/", "/icona/"];

/**
 * Pagine e file uguali per tutti, anche senza login: informativa privacy (NF-05), manifest
 * e service worker dell'app installabile (il browser li chiede senza cookie).
 */
const OPEN_PATHS = new Set(["/privacy", "/manifest.webmanifest", "/sw.js"]);

function matches(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function isOpen(pathname: string): boolean {
  if (OPEN_PATHS.has(pathname)) return true;
  return OPEN_PREFIXES.some(
    (prefix) => pathname.startsWith(prefix) || pathname === prefix.slice(0, -1),
  );
}

function isGuestPage(pathname: string): boolean {
  return GUEST_PATHS.some((base) => matches(pathname, base));
}

/** L'area admin non ha una pagina sua: /admin porta alla pagina iniziale dello staff. */
function isAdminRoot(pathname: string): boolean {
  const path = pathname.split(/[?#]/, 1)[0];
  return path === "/admin" || path === "/admin/";
}

/** Vero se il ruolo può aprire il percorso. */
export function canAccess(pathname: string, role: Role): boolean {
  if (matches(pathname, "/admin")) return STAFF_ROLES.includes(role);
  if (matches(pathname, "/app")) return role === "client";
  return true;
}

/**
 * Dove mandare l'utente dopo il login: `next` se è un percorso interno che il suo ruolo
 * può aprire, altrimenti la home del ruolo. Blocca i redirect verso altri siti.
 */
export function resolvePostLoginPath(role: Role, next: string | null | undefined): string {
  if (
    next &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\") &&
    next !== "/" &&
    !isGuestPage(next) &&
    !isAdminRoot(next) &&
    canAccess(next, role)
  ) {
    return next;
  }
  return ROLE_HOME[role];
}

function loginWithNext(pathname: string, search: string): string {
  if (pathname === "/") return LOGIN_PATH;
  const next = encodeURIComponent(`${pathname}${search}`);
  return `${LOGIN_PATH}?next=${next}`;
}

/** Decide se lasciar passare la richiesta o reindirizzarla. */
export function decideRoute(pathname: string, search: string, visitor: Visitor): RouteDecision {
  if (isOpen(pathname)) return { type: "next" };

  if (visitor.kind === "anonymous") {
    if (isGuestPage(pathname)) return { type: "next" };
    return { type: "redirect", to: loginWithNext(pathname, search) };
  }

  // Account disattivato o senza profilo: la sessione si chiude e non entra (S-07).
  if (visitor.kind === "no-profile" || visitor.status === "disabled") {
    if (isGuestPage(pathname)) return { type: "next", signOut: true };
    return {
      type: "redirect",
      to: `${LOGIN_PATH}?errore=${DISABLED_ERROR}`,
      signOut: true,
    };
  }

  const home = ROLE_HOME[visitor.role];
  if (pathname === "/" || isGuestPage(pathname)) return { type: "redirect", to: home };
  if (!canAccess(pathname, visitor.role)) return { type: "redirect", to: home };
  if (isAdminRoot(pathname)) return { type: "redirect", to: home };
  return { type: "next" };
}
