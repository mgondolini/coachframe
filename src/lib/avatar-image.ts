import { AVATAR_SIZE_PX } from "@/lib/constants";

/**
 * Ritaglio dell'immagine del profilo nel browser (P-01): quadrato centrale ridimensionato a
 * 512 px. Così sul server arriva un file piccolo e già pronto.
 */

export class AvatarImageError extends Error {}

async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new AvatarImageError(
      "Questo browser non riesce ad aprire l'immagine. Prova con una foto JPG o PNG.",
    );
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function cropAvatar(file: File, size = AVATAR_SIZE_PX): Promise<Blob> {
  const bitmap = await decode(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new AvatarImageError("Non siamo riusciti a preparare l'immagine.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();

  // WebP dove il browser lo sa scrivere, altrimenti JPEG.
  const webp = await toBlob(canvas, "image/webp", 0.9);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob(canvas, "image/jpeg", 0.9);
  if (!jpeg) throw new AvatarImageError("Non siamo riusciti a preparare l'immagine.");
  return jpeg;
}
