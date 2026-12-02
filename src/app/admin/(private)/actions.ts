"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import {
  duplicateProperty,
  lockProperty,
  saveProperty,
  updatePhotos,
} from "@/lib/admin-properties";
import { availabilitySchema, propertyInput, publicationSchema } from "@/lib/catalog";
import { maxPhotos } from "@/lib/storage";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import ptBR from "zod/v4/locales/pt-BR.js";

export type ActionState = {
  message?: string;
  errors?: Record<string, string[] | undefined>;
  success?: boolean;
  values?: Record<string, string | boolean>;
};
const uuid = z.uuid();

function invalidate(id: string, slug: string) {
  revalidatePath("/");
  revalidatePath(`/imoveis/${slug}`);
  revalidatePath("/admin");
  revalidatePath(`/admin/imoveis/${id}`);
}

export async function submitProperty(
  id: string | null,
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const values: Record<string, string | boolean> = {};
  for (const key of Object.keys(propertyInput.shape)) {
    values[key] = key === "showAddress" ? form.get(key) === "on" : String(form.get(key) ?? "");
  }
  const parsed = propertyInput.safeParse(values, { error: ptBR().localeError });
  if (!parsed.success)
    return {
      message: "Revise os campos indicados.",
      errors: parsed.error.flatten().fieldErrors,
      values,
    };
  if (id && !uuid.safeParse(id).success) return { message: "Imóvel inválido.", values };
  let property;
  try {
    property = await saveProperty(parsed.data, id ?? undefined);
  } catch (error) {
    console.error("Falha ao salvar imóvel", error);
    return { message: "Não foi possível salvar o imóvel. Tente novamente.", values };
  }
  invalidate(property.id, property.slug);
  if (!id) redirect(`/admin/imoveis/${property.id}?created=1#fotografias`);
  return { message: "Alterações salvas.", success: true, values };
}

export async function submitPhotos(id: string, payload: unknown): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({
      photos: z
        .array(z.object({ id: uuid, alt: z.string().trim().min(1).max(180) }))
        .max(maxPhotos),
      removed: z.array(uuid).max(maxPhotos),
      cover: uuid.nullable(),
    })
    .safeParse(payload);
  if (!uuid.safeParse(id).success || !parsed.success)
    return { message: "Verifique os textos alternativos e a foto de capa." };
  try {
    await updatePhotos(id, parsed.data.photos, parsed.data.removed, parsed.data.cover);
  } catch (error) {
    console.error("Falha ao atualizar fotos", error);
    return {
      message:
        "Não foi possível salvar as fotos. Mantenha as alterações e recarregue a página se outra sessão modificou o anúncio.",
    };
  }
  const property = await db.property.findUniqueOrThrow({ where: { id }, select: { slug: true } });
  invalidate(id, property.slug);
  return { success: true, message: "Fotografias atualizadas." };
}

export async function manageProperty(
  id: string,
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!uuid.safeParse(id).success) return { message: "Imóvel inválido." };
  const input = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("publication"), value: publicationSchema }),
      z.object({ action: z.literal("availability"), value: availabilitySchema }),
      z.object({ action: z.literal("duplicate") }),
      z.object({ action: z.literal("delete"), confirm: z.literal("yes") }),
    ])
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { message: "Selecione uma operação válida." };
  const { data } = input;
  let destination: string | undefined;
  try {
    if (data.action === "duplicate") {
      const draft = await duplicateProperty(id);
      revalidatePath("/admin");
      destination = `/admin/imoveis/${draft.id}?duplicated=1`;
    } else {
      const property = await db.$transaction(async (tx) => {
        await lockProperty(tx, id);
        if (data.action === "delete") return tx.property.delete({ where: { id } });
        if (data.action === "availability")
          return tx.property.update({ where: { id }, data: { availability: data.value } });
        const current = await tx.property.findUniqueOrThrow({ where: { id } });
        return tx.property.update({
          where: { id },
          data: {
            publication: data.value,
            publishedAt:
              data.value === "PUBLISHED" && current.publication !== "PUBLISHED"
                ? new Date()
                : current.publishedAt,
          },
        });
      });
      invalidate(id, property.slug);
      if (data.action === "delete") destination = "/admin?deleted=1";
    }
  } catch (error) {
    console.error("Falha na operação administrativa", error);
    return { message: "Não foi possível concluir a operação. Tente novamente." };
  }
  if (destination) redirect(destination);
  return { message: "Anúncio atualizado.", success: true };
}
