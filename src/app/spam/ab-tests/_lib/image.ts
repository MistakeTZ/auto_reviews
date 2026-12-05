/**
 * Photo B is checked and prepared in the browser:
 * - WB accepts JPG/PNG/WebP from 700×900 px and recommends 900×1200 (3:4);
 * - the upload goes through proxies with a ~1 MB body limit, so bigger files
 *   are re-encoded to JPEG, keeping at least 900×1200 when the source allows;
 * - a small preview is made here because the server has no image library.
 */

const TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 900 * 1024;
const MIN_W = 700;
const MIN_H = 900;
const GOOD_W = 900;
const GOOD_H = 1200;
const MAX_SIDE = 2400;
const THUMB_W = 300;

export type PhotoIssue = "type" | "size" | "decode" | "tooSmall";
export type PhotoWarning = "small" | "ratio" | "compressed";

export type PreparedPhoto = {
  upload: Blob;
  uploadName: string;
  thumb: Blob | null;
  previewUrl: string;
  width: number;
  height: number;
  uploadBytes: number;
  warnings: PhotoWarning[];
};

export type PrepareResult = { ok: true; photo: PreparedPhoto } | { ok: false; issue: PhotoIssue; width?: number; height?: number };

function isAllowedType(file: File): boolean {
  if (TYPES.includes(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function draw(bitmap: ImageBitmap, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // JPEG has no transparency: put transparent PNG/WebP on white, like WB does.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
  }
  return canvas;
}

async function compress(bitmap: ImageBitmap): Promise<Blob | null> {
  const { width, height } = bitmap;
  let scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  // Never go below 900×1200 when the source is bigger than that (or below its own size otherwise).
  const minScale = Math.min(1, Math.max(GOOD_W / width, GOOD_H / height));
  for (let step = 0; step < 6; step++) {
    const canvas = draw(bitmap, Math.round(width * scale), Math.round(height * scale));
    for (const quality of [0.92, 0.86, 0.8]) {
      const blob = await toBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
    }
    if (scale <= minScale) break;
    scale = Math.max(minScale, scale * 0.8);
  }
  const canvas = draw(bitmap, Math.round(width * minScale), Math.round(height * minScale));
  const blob = await toBlob(canvas, "image/jpeg", 0.72);
  return blob && blob.size <= MAX_UPLOAD_BYTES ? blob : null;
}

export async function preparePhoto(file: File): Promise<PrepareResult> {
  if (!isAllowedType(file)) return { ok: false, issue: "type" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, issue: "size" };

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { ok: false, issue: "decode" };
  }
  try {
    const { width, height } = bitmap;
    if (width < MIN_W || height < MIN_H) return { ok: false, issue: "tooSmall", width, height };

    const warnings: PhotoWarning[] = [];
    if (width < GOOD_W || height < GOOD_H) warnings.push("small");
    if (Math.abs(width / height - 0.75) > 0.02) warnings.push("ratio");

    let upload: Blob = file;
    let uploadName = file.name || "photo.jpg";
    if (file.size > MAX_UPLOAD_BYTES) {
      const compressed = await compress(bitmap);
      if (!compressed) return { ok: false, issue: "size" };
      upload = compressed;
      uploadName = uploadName.replace(/\.\w+$/, "") + ".jpg";
      warnings.push("compressed");
    }

    const thumbHeight = Math.round((height / width) * THUMB_W);
    const thumb = await toBlob(draw(bitmap, THUMB_W, thumbHeight), "image/jpeg", 0.82);
    return {
      ok: true,
      photo: {
        upload,
        uploadName,
        thumb,
        previewUrl: URL.createObjectURL(thumb ?? file),
        width,
        height,
        uploadBytes: upload.size,
        warnings,
      },
    };
  } finally {
    bitmap.close();
  }
}

export function formatBytes(bytes: number, lang: "ru" | "en"): string {
  const unit = lang === "ru" ? ["КБ", "МБ"] : ["KB", "MB"];
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ${unit[0]}`;
  return `${(bytes / 1024 / 1024).toFixed(1)} ${unit[1]}`;
}
