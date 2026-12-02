import { adminSession } from "@/lib/admin";
import { addPhoto } from "@/lib/admin-properties";
import { db } from "@/lib/db";
import { maxPhotoBytes, maxPhotos, storage } from "@/lib/storage";
import { siteUrl } from "@/lib/site";
import { z } from "zod";

const fail = (message: string, status: number) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(siteUrl).origin)
    return fail("Origem não permitida.", 403);
  if (!(await adminSession())) return fail("Sessão administrativa necessária.", 401);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail("Imóvel não encontrado.", 404);
  const property = await db.property.findUnique({
    where: { id },
    select: { _count: { select: { images: true } } },
  });
  if (!property) return fail("Imóvel não encontrado.", 404);
  if (property._count.images >= maxPhotos) return fail("Limite de 24 fotos por imóvel.", 409);
  const length = Number(request.headers.get("content-length"));
  if (length > maxPhotoBytes) return fail("Cada foto pode ter até 12 MB.", 413);
  if (!request.body) return fail("Envie uma fotografia.", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxPhotoBytes) {
        await reader.cancel();
        return fail("Cada foto pode ter até 12 MB.", 413);
      }
      chunks.push(value);
    }
    const buffer = Buffer.concat(chunks);
    // Recognize permitted signatures before invoking a decoder.
    const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp =
      buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    if (!jpeg && !png && !webp) {
      const brand = buffer.toString("ascii", 8, 12);
      if (
        buffer.toString("ascii", 4, 8) === "ftyp" &&
        /^(heic|heix|hevc|hevx|heim|heis|heif|mif1|msf1)$/.test(brand)
      ) {
        return fail("Foto HEIC/HEIF. Exporte como JPEG antes de enviar.", 415);
      }
      return fail("Envie uma foto JPEG, PNG ou WebP.", 415);
    }
    const asset = await storage.put(buffer);
    try {
      const photo = await addPhoto(id, asset);
      return Response.json(
        { id: photo.id, key: photo.key, alt: photo.alt, cover: photo.cover },
        { status: 201, headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      console.error("Falha ao registrar fotografia", error);
      return fail("Não foi possível registrar a foto. Confira o limite e tente novamente.", 409);
    }
  } catch (error) {
    console.error("Falha no processamento da fotografia", error);
    return fail("Não foi possível processar a foto. Verifique o formato e a resolução.", 422);
  }
}
