import { execFileSync } from "node:child_process";
import { createDecipheriv, createECDH, createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Servizio push finto per i test e2e (NT-02). Chromium dei test non si iscrive a un servizio
 * push vero: il browser riceve un'iscrizione finta che punta qui, il server dell'app ci manda
 * le push come a Google o Apple e il test le decifra per controllarne il contenuto.
 */

export const E2E_PUSH_PORT = 55399;
/** Porta in chiaro da cui i test leggono le push ricevute. */
export const E2E_PUSH_INBOX_PORT = 55400;
/** Endpoint che risponde 410, come un dispositivo che non esiste più. */
export const E2E_PUSH_GONE = "scaduto";

const CERT_DIR = path.join(tmpdir(), "coachframe-e2e-push");
export const E2E_PUSH_CERT = path.join(CERT_DIR, "cert.pem");
const KEY = path.join(CERT_DIR, "key.pem");

/**
 * Certificato di prova per 127.0.0.1, creato una volta con openssl. Il server dei test lo
 * accetta tramite NODE_EXTRA_CA_CERTS (playwright.config.ts): nessun controllo TLS si spegne.
 */
export function ensurePushCertificate(): string {
  if (existsSync(E2E_PUSH_CERT) && existsSync(KEY)) return E2E_PUSH_CERT;
  mkdirSync(CERT_DIR, { recursive: true });
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-days",
      "30",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1,DNS:localhost",
      "-keyout",
      KEY,
      "-out",
      E2E_PUSH_CERT,
    ],
    { stdio: "ignore" },
  );
  return E2E_PUSH_CERT;
}

export function pushEndpoint(id: string): string {
  return `https://127.0.0.1:${E2E_PUSH_PORT}/push/${id}`;
}

/** Avvia il servizio finto: lo chiama global-setup, restituisce la funzione per chiuderlo. */
export async function startFakePushService(): Promise<() => Promise<void>> {
  ensurePushCertificate();
  const inbox = new Map<string, string[]>();

  const push = createHttpsServer(
    { cert: readFileSync(E2E_PUSH_CERT), key: readFileSync(KEY) },
    (request, response) => {
      const id = (request.url ?? "").replace(/^\/push\//, "");
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        if (id === E2E_PUSH_GONE) {
          response.writeHead(410).end();
          return;
        }
        inbox.set(id, [...(inbox.get(id) ?? []), Buffer.concat(chunks).toString("base64")]);
        response.writeHead(201).end();
      });
    },
  );
  const reader = createHttpServer((request, response) => {
    const id = (request.url ?? "").replace(/^\/ricevute\//, "");
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(inbox.get(id) ?? []));
  });

  await Promise.all(
    [
      [push, E2E_PUSH_PORT],
      [reader, E2E_PUSH_INBOX_PORT],
    ].map(
      ([server, port]) =>
        new Promise<void>((resolve, reject) => {
          const listening = server as typeof push;
          listening.once("error", reject);
          listening.listen(port as number, "127.0.0.1", () => resolve());
        }),
    ),
  );
  return async () => {
    await Promise.all(
      [push, reader].map((server) => new Promise<void>((resolve) => server.close(() => resolve()))),
    );
  };
}

/** Le push arrivate a un endpoint, ancora cifrate (base64). */
export async function receivedPushes(id: string): Promise<string[]> {
  const response = await fetch(`http://127.0.0.1:${E2E_PUSH_INBOX_PORT}/ricevute/${id}`);
  return (await response.json()) as string[];
}

/** Chiavi di un dispositivo finto: quelle che il browser darebbe al server. */
export function fakeDeviceKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return {
    ecdh,
    auth,
    p256dh: ecdh.getPublicKey().toString("base64url"),
    authSecret: auth.toString("base64url"),
  };
}

function hmac(key: Buffer, data: Buffer): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

/** Decifra una push "aes128gcm" (RFC 8291), come farebbe il browser. */
export function decryptPush(bodyBase64: string, device: ReturnType<typeof fakeDeviceKeys>): string {
  const body = Buffer.from(bodyBase64, "base64");
  const salt = body.subarray(0, 16);
  const idLength = body[20]!;
  const serverKey = body.subarray(21, 21 + idLength);
  const content = body.subarray(21 + idLength);

  const shared = device.ecdh.computeSecret(serverKey);
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0"),
    device.ecdh.getPublicKey(),
    serverKey,
  ]);
  const ikm = hmac(hmac(device.auth, shared), Buffer.concat([keyInfo, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);

  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(content.subarray(content.length - 16));
  const padded = Buffer.concat([
    decipher.update(content.subarray(0, content.length - 16)),
    decipher.final(),
  ]);
  // Il testo finisce con il delimitatore 0x02 seguito da zeri.
  let end = padded.length - 1;
  while (end >= 0 && padded[end] === 0) end--;
  return padded.subarray(0, end).toString("utf8");
}
