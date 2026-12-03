import type { APIRoute } from "astro";
import { eq } from "drizzle-orm";
import { z } from "zod";
import ptBR from "zod/v4/locales/pt-BR.js";
import { database } from "@/lib/db";
import { availabilitySchema, propertyInput, publicationSchema } from "@/lib/catalog";
import {
  Conflict,
  changeStatus,
  duplicateProperty,
  maxPhotos,
  saveProperty,
  updatePhotos,
} from "@/lib/admin-properties";
import { properties } from "@/lib/schema";
import { readLimited } from "@/lib/storage";
import type { ActionState } from "@/lib/admin-http";

const uuid = z.uuid();
const photoSchema = z.object({
  photos: z.array(z.object({ id: uuid, alt: z.string().trim().min(1).max(180) })).max(maxPhotos),
  removed: z.array(uuid).max(maxPhotos),
  cover: uuid.nullable(),
});
const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publication"), value: publicationSchema }),
  z.object({ action: z.literal("availability"), value: availabilitySchema }),
  z.object({ action: z.literal("duplicate") }),
  z.object({ action: z.literal("delete"), confirm: z.literal("yes") }),
]);
const requestSchema = z.object({
  type: z.enum(["property", "manage", "photos"]),
  id: uuid.nullable(),
  payload: z.unknown(),
});
const respond = (body: ActionState, status = 200) => Response.json(body, { status });

export const POST: APIRoute = async ({ locals, request }) => {
  if (!locals.admin) return respond({ message: "Sessão administrativa necessária." }, 401);
  let data;
  try {
    data = requestSchema.parse(
      JSON.parse(new TextDecoder().decode(await readLimited(request, 24_000))),
    );
  } catch {
    return respond({ message: "Envio inválido." }, 400);
  }
  const binding = locals.bindings.DB;
  const db = database(binding);
  try {
    if (data.type === "property") {
      const values = z
        .record(z.string(), z.union([z.string(), z.boolean()]))
        .safeParse(data.payload);
      if (!values.success) return respond({ message: "Campos inválidos." }, 400);
      const result = propertyInput.safeParse(values.data, { error: ptBR().localeError });
      if (!result.success)
        return respond(
          {
            message: "Revise os campos indicados.",
            errors: z.flattenError(result.error).fieldErrors,
            values: values.data,
          },
          422,
        );
      const id = await saveProperty(binding, result.data, data.id ?? undefined);
      return respond(
        data.id
          ? { message: "Alterações salvas.", success: true, values: values.data }
          : {
              success: true,
              propertyId: id,
              destination: `/admin/imoveis/${id}?created=1#fotografias`,
            },
      );
    }
    if (!data.id) return respond({ message: "Imóvel inválido." }, 400);
    if (data.type === "photos") {
      const result = photoSchema.safeParse(data.payload);
      if (!result.success)
        return respond({ message: "Verifique os textos alternativos e a foto de capa." }, 422);
      await updatePhotos(
        binding,
        data.id,
        result.data.photos,
        result.data.removed,
        result.data.cover,
      );
      return respond({ success: true, message: "Fotografias atualizadas." });
    }
    const result = operation.safeParse(data.payload);
    if (!result.success) return respond({ message: "Selecione uma operação válida." }, 422);
    const op = result.data;
    if (op.action === "duplicate")
      return respond({
        success: true,
        destination: `/admin/imoveis/${await duplicateProperty(binding, data.id)}?duplicated=1`,
      });
    if (op.action === "delete") {
      await db.delete(properties).where(eq(properties.id, data.id));
      return respond({ success: true, destination: "/admin?deleted=1" });
    }
    await changeStatus(
      db,
      data.id,
      op.action === "publication" ? { publication: op.value } : { availability: op.value },
    );
    return respond({ success: true, destination: `/admin/imoveis/${data.id}?updated=1` });
  } catch (error) {
    if (error instanceof Conflict) return respond({ message: error.message }, 409);
    console.error("Falha ao executar operação administrativa.");
    return respond({ message: "Não foi possível concluir a operação. Tente novamente." }, 500);
  }
};
