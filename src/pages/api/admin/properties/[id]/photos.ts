import type { APIRoute } from "astro";
import { z } from "zod";
import { attachPhoto, Conflict } from "@/lib/admin-properties";
import { photoObject, variantNames } from "@/lib/media-format";
import { writePhotos } from "@/lib/storage";

const fail = (message: string, status: number) => Response.json({ message }, { status });
export const POST: APIRoute = async ({ locals, params, request }) => {
  if (!locals.admin) return fail("Sessão administrativa necessária.", 401);
  const id = z.uuid().safeParse(params.id);
  if (!id.success) return fail("Imóvel não encontrado.", 404);
  let photo;
  try {
    photo = await writePhotos(locals.bindings.PHOTOS, request);
    return Response.json(await attachPhoto(locals.bindings.DB, id.data, photo), { status: 201 });
  } catch (error) {
    if (error instanceof Conflict) {
      const key = photo?.key;
      if (key)
        await locals.bindings.PHOTOS.delete(
          variantNames.map((name) => photoObject(key, name)),
        ).catch(() => {});
      return fail(error.message, 409);
    }
    if (error instanceof RangeError) return fail("Fotografia acima do limite de envio.", 413);
    return fail("Fotografia inválida. Selecione um JPEG, PNG ou WebP e tente novamente.", 422);
  }
};
