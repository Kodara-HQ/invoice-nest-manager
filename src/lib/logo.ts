/** Largest logo we keep, in characters of data URL. Matches the database check. */
export const MAX_LOGO_LENGTH = 500_000;

/** Fit a w×h image inside a maxW×maxH box, keeping its proportions. */
export function fitInside(w: number, h: number, maxW: number, maxH: number): { w: number; h: number } {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  const scale = Math.min(maxW / w, maxH / h, 1);
  return { w: w * scale, h: h * scale };
}

/** Read an uploaded image and shrink it to a small PNG data URL (JPEG if the PNG is still too big). */
export async function fileToLogoDataUrl(file: File, maxPx = 600): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (PNG, JPG, SVG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That image could not be read."));
      el.src = url;
    });
    const { w, h } = fitInside(img.naturalWidth || maxPx, img.naturalHeight || maxPx, maxPx, maxPx);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL("image/png");
    if (data.length > MAX_LOGO_LENGTH) {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      data = canvas.toDataURL("image/jpeg", 0.85);
    }
    if (data.length > MAX_LOGO_LENGTH) throw new Error("That logo is too detailed to store. Try a simpler or smaller image.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
