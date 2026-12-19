import { AVATAR_SIZE_PX, LOGO_MIN_SIZE_PX, LOGO_SIZE_PX } from "@/lib/constants";
import type { ErrorKey } from "@/i18n/keys";

/**
 * Ritaglio delle immagini nel browser, profilo (P-01) e logo dello studio (A-16): quadrato
 * centrale ridimensionato. Così sul server arriva un file piccolo e già pronto.
 */

/** Errore con il codice del testo da mostrare. */
export class AvatarImageError extends Error {
  constructor(readonly code: ErrorKey) {
    super(code);
  }
}

async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new AvatarImageError("profile.errors.avatarUnsupported");
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Quadrato centrale dell'immagine, ridimensionato a `size` px. */
function drawSquare(bitmap: ImageBitmap, size: number): HTMLCanvasElement {
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new AvatarImageError("profile.errors.avatarPrepare");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas;
}

export async function cropAvatar(file: File, size = AVATAR_SIZE_PX): Promise<Blob> {
  const canvas = drawSquare(await decode(file), size);

  // WebP dove il browser lo sa scrivere, altrimenti JPEG.
  const webp = await toBlob(canvas, "image/webp", 0.9);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob(canvas, "image/jpeg", 0.9);
  if (!jpeg) throw new AvatarImageError("profile.errors.avatarPrepare");
  return jpeg;
}

/**
 * Logo dello studio (A-16): almeno 512 px di lato, ritagliato quadrato e salvato fino a
 * 1024 px. WebP o PNG, così la trasparenza resta.
 */
export async function cropLogo(file: File): Promise<Blob> {
  const bitmap = await decode(file);
  const side = Math.min(bitmap.width, bitmap.height);
  if (side < LOGO_MIN_SIZE_PX) {
    bitmap.close();
    throw new AvatarImageError("settings.errors.logoTooSmall");
  }
  const canvas = drawSquare(bitmap, Math.min(side, LOGO_SIZE_PX));

  const webp = await toBlob(canvas, "image/webp", 0.92);
  if (webp && webp.type === "image/webp") return webp;
  const png = await toBlob(canvas, "image/png", 1);
  if (!png) throw new AvatarImageError("profile.errors.avatarPrepare");
  return png;
}
