import { variantLimits, variantNames, variants, type Variant } from "@/lib/media-format";

async function render(image: ImageBitmap, name: Variant) {
  const canvas = document.createElement("canvas");
  const size = variants[name];
  const scale = Math.min(1, size / Math.max(image.width, image.height));
  canvas.width = name === "social" ? 1200 : Math.max(1, Math.round(image.width * scale));
  canvas.height = name === "social" ? 630 : Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Seu navegador não conseguiu processar a foto.");
  ctx.fillStyle = "#f7f6f2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const factor = Math.max(canvas.width / image.width, canvas.height / image.height);
  const w = name === "social" ? image.width * factor : canvas.width;
  const h = name === "social" ? image.height * factor : canvas.height;
  ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  for (const quality of [0.83, 0.71, 0.59, 0.47, 0.35]) {
    const output = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (output?.type === "image/jpeg" && output.size <= variantLimits[name]) return output;
  }
  throw new Error("Não foi possível reduzir a fotografia. Selecione uma imagem menor.");
}

export async function optimizePhoto(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Não foi possível abrir a foto. Exporte como JPEG.");
  });
  try {
    const pieces: Blob[] = [];
    for (const name of variantNames) pieces.push(await render(image, name));
    const header = new DataView(new ArrayBuffer(16));
    pieces.forEach((piece, index) => header.setUint32(index * 4, piece.size));
    return new Blob([header.buffer, ...pieces], { type: "application/octet-stream" });
  } finally {
    image.close();
  }
}
