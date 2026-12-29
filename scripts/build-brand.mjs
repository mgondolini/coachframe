/**
 * Icone e immagini del marchio dai file SVG in public/brand:
 * favicon.ico e icon.png in src/app (foglie su verde foresta; l'icona Apple è /icona/apple)
 * e wellup.png (logo per sfondo chiaro, per le email, che non mostrano gli SVG).
 */
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BRAND = "#0F2D2B";
const root = new URL("..", import.meta.url);
const file = (path) => new URL(path, root);

const leaf = (await readFile(file("public/brand/leaf.svg"), "utf8"))
  .replace("#0F2D2B", "#FFFFFF")
  .replace('viewBox="0 0 32 32"', 'viewBox="-8 -8 48 48"');

/** Foglie centrate su verde foresta, quadrato di `size` pixel. */
function leafIcon(size) {
  return sharp(Buffer.from(leaf), { density: Math.ceil((size / 48) * 72 * 2) })
    .resize(size, size)
    .flatten({ background: BRAND })
    .ensureAlpha()
    .png()
    .toBuffer();
}

/** ICO con immagini PNG dentro (supportato da tutti i browser attuali). */
function ico(pngs) {
  const header = Buffer.alloc(6 + pngs.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map(({ data }) => data)]);
}

const sizes = [16, 32, 48];
const favicon = await Promise.all(
  sizes.map(async (size) => ({ size, data: await leafIcon(size) })),
);
await writeFile(file("src/app/favicon.ico"), ico(favicon));
await writeFile(file("src/app/icon.png"), await leafIcon(512));

const logo = await readFile(file("public/brand/wellup.svg"));
await sharp(logo, { density: 216 })
  .resize({ width: 324 })
  .png()
  .toFile(file("public/brand/wellup.png").pathname);
console.log("Icone e logo generati.");
