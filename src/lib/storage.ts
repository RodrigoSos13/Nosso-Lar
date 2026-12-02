import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, rename } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

export const mediaRoot = resolve(/* turbopackIgnore: true */ process.env.MEDIA_ROOT ?? "storage");
export const mediaKey = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const variants = { thumb: 480, card: 900, full: 1920, social: 1200 } as const;
export type Variant = keyof typeof variants;
export const maxPhotoBytes = 12 * 1024 * 1024;
export const maxPhotos = 24;

function directory(key: string) {
  if (!mediaKey.test(key)) throw new Error("Chave de mídia inválida.");
  return resolve(mediaRoot, key);
}

export interface ImageStorage {
  put(bytes: Buffer): Promise<{ key: string; width: number; height: number; bytes: number }>;
  read(key: string, variant: Variant): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

export const storage: ImageStorage = {
  async put(bytes) {
    if (!bytes.length || bytes.length > maxPhotoBytes)
      throw new Error("Cada foto pode ter até 12 MB.");
    const source = sharp(bytes, { limitInputPixels: 36_000_000, failOn: "warning" });
    const meta = await source.metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) !== 1)
      throw new Error("Envie uma foto JPEG, PNG ou WebP sem animação.");
    const key = randomUUID();
    const target = directory(key);
    const staged = target + ".pending";
    await mkdir(staged, { recursive: true, mode: 0o750 });
    try {
      let result: { width: number; height: number; size: number } | undefined;
      for (const [variant, width] of Object.entries(variants)) {
        const image = source.clone().autoOrient();
        if (variant === "social") {
          await image
            .resize({ width, height: 630, fit: "cover" })
            .flatten({ background: "#f7f6f2" })
            .jpeg({ quality: 83 })
            .toFile(resolve(staged, "social.jpg"));
        } else {
          const info = await image
            .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
            .webp({ quality: variant === "full" ? 85 : 80 })
            .toFile(resolve(staged, variant + ".webp"));
          if (variant === "full") result = info;
        }
      }
      if (!result) throw new Error("Não foi possível processar a foto.");
      await rename(staged, target);
      return { key, width: result.width, height: result.height, bytes: result.size };
    } catch (error) {
      await rm(staged, { recursive: true, force: true });
      throw error;
    }
  },
  async read(key, variant) {
    return readFile(
      /* turbopackIgnore: true */ resolve(
        directory(key),
        variant === "social" ? "social.jpg" : variant + ".webp",
      ),
    );
  },
  async remove(key) {
    return rm(directory(key), { recursive: true, force: true });
  },
};
