import { and, eq, sql } from "drizzle-orm";
import { database } from "@/lib/db";
import { findProperty, newIdentity } from "@/lib/properties";
import { images, owners, properties } from "@/lib/schema";
import type { propertyInput } from "@/lib/catalog";
import { searchText } from "@/lib/search.mjs";
import type { z } from "zod";

export const maxPhotos = 24;
export class Conflict extends Error {}

export async function saveProperty(
  binding: D1Database,
  input: z.output<typeof propertyInput>,
  id?: string,
) {
  const db = database(binding);
  const { ownerName, whatsapp, ...fields } = input;
  const data = { ...fields, searchText: searchText(fields) };
  const now = new Date().toISOString();
  const owner = db
    .insert(owners)
    .values({ id: crypto.randomUUID(), name: ownerName, whatsapp, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: owners.whatsapp, set: { name: ownerName, updatedAt: now } });
  const ownerId = sql<string>`(select id from owners where whatsapp = ${whatsapp})`;
  if (id) {
    const update = db
      .update(properties)
      .set({
        ...data,
        ownerId,
        updatedAt: now,
        publishedAt: sql`case when ${data.publication} = 'PUBLISHED' and publication <> 'PUBLISHED' then ${now} else published_at end`,
      })
      .where(eq(properties.id, id))
      .returning({ id: properties.id });
    const [, result] = await db.batch([owner, update]);
    if (!result.length) throw new Conflict("Imóvel não encontrado.");
    return id;
  }
  const created = crypto.randomUUID();
  await db.batch([
    owner,
    db.insert(properties).values({
      ...data,
      ...newIdentity(data.title),
      id: created,
      ownerId,
      createdAt: now,
      updatedAt: now,
      publishedAt: data.publication === "PUBLISHED" ? now : null,
    }),
  ]);
  return created;
}

export async function duplicateProperty(binding: D1Database, id: string) {
  const db = database(binding);
  const source = await findProperty(db, id, "id");
  if (!source) throw new Conflict("Imóvel não encontrado.");
  const { id: previousId, owner, images: photos, ...fields } = source;
  if (previousId !== id || owner.id !== fields.ownerId) throw new Conflict("Imóvel inconsistente.");
  const title = (fields.title.slice(0, 90) + " (cópia)").trim();
  const newId = crypto.randomUUID();
  const now = new Date().toISOString();
  const insert = db.insert(properties).values({
    ...fields,
    ...newIdentity(title),
    id: newId,
    title,
    searchText: searchText({ ...fields, title }),
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
    publication: "DRAFT",
    mediaRevision: 0,
  });
  // The snapshot can safely reuse immutable R2 keys. Cleanup operates only offline, with writers paused.
  const copies = photos.map((photo) =>
    db
      .insert(images)
      .values({ ...photo, id: crypto.randomUUID(), propertyId: newId, createdAt: now }),
  );
  await db.batch([insert, ...copies]);
  return newId;
}

export async function attachPhoto(
  binding: D1Database,
  id: string,
  asset: { key: string; width: number; height: number; bytes: number },
) {
  const now = new Date().toISOString();
  const photoId = crypto.randomUUID();
  const [result] = await binding.batch([
    binding
      .prepare(
        `insert into property_images (id,property_id,key,alt,width,height,bytes,position,cover,created_at)
      select ?, p.id, ?, 'Foto ' || (count(i.id) + 1) || ' de ' || p.title,
        ?, ?, ?, coalesce(max(i.position), -1) + 1, count(i.id) = 0, ?
      from properties p left join property_images i on i.property_id = p.id
      where p.id = ? group by p.id having count(i.id) < ${maxPhotos}
      returning id,key,alt,cover`,
      )
      .bind(photoId, asset.key, asset.width, asset.height, asset.bytes, now, id),
    binding
      .prepare(
        "update properties set media_revision=media_revision+1, updated_at=? where id=? and exists(select 1 from property_images where id=?)",
      )
      .bind(now, id, photoId),
  ]);
  const photo = result.results[0] as
    { id: string; key: string; alt: string; cover: number } | undefined;
  if (!photo) throw new Conflict("Imóvel não encontrado ou limite de 24 fotos atingido.");
  return { ...photo, cover: Boolean(photo.cover) };
}

export async function updatePhotos(
  binding: D1Database,
  id: string,
  photos: { id: string; alt: string }[],
  removed: string[],
  cover: string | null,
) {
  const db = database(binding);
  const [current] = await db
    .select({ revision: properties.mediaRevision })
    .from(properties)
    .where(eq(properties.id, id));
  if (!current) throw new Conflict("Imóvel não encontrado.");
  const existing = await db.select({ id: images.id }).from(images).where(eq(images.propertyId, id));
  const submission = new Set([...photos.map((photo) => photo.id), ...removed]);
  if (
    submission.size !== photos.length + removed.length ||
    existing.length !== submission.size ||
    existing.some((photo) => !submission.has(photo.id))
  )
    throw new Conflict("A lista de fotos mudou. Recarregue a página.");
  if (photos.length ? !photos.some((photo) => photo.id === cover) : cover !== null)
    throw new Conflict("Selecione uma capa.");
  const guard = binding.prepare("select 1");
  const revisionClause = "and exists (select 1 from properties where id=? and media_revision=?)";
  const reset = binding
    .prepare(`update property_images set cover=0 where property_id=? and cover=1 ${revisionClause}`)
    .bind(id, id, current.revision);
  const removals = removed.map((photoId) =>
    binding
      .prepare(`delete from property_images where property_id=? and id=? ${revisionClause}`)
      .bind(id, photoId, id, current.revision),
  );
  const updates = photos.map((photo, index) =>
    binding
      .prepare(
        `update property_images set alt=?,position=?,cover=? where property_id=? and id=? ${revisionClause}`,
      )
      .bind(photo.alt, index, photo.id === cover ? 1 : 0, id, photo.id, id, current.revision),
  );
  const results = await binding.batch([
    guard,
    reset,
    ...removals,
    ...updates,
    binding
      .prepare(
        "update properties set media_revision=media_revision+1,updated_at=? where id=? and media_revision=?",
      )
      .bind(new Date().toISOString(), id, current.revision),
  ]);
  if (!results.at(-1)?.meta.changes)
    throw new Conflict("A lista de fotos mudou. Recarregue a página.");
}

export async function changeStatus(
  db: ReturnType<typeof database>,
  id: string,
  state:
    | { publication: (typeof properties.$inferSelect)["publication"] }
    | { availability: (typeof properties.$inferSelect)["availability"] },
) {
  const now = new Date().toISOString();
  const updated = await db
    .update(properties)
    .set({
      ...state,
      updatedAt: now,
      ...("publication" in state
        ? {
            publishedAt: sql`case when ${state.publication} = 'PUBLISHED' and publication <> 'PUBLISHED' then ${now} else published_at end`,
          }
        : {}),
    })
    .where(and(eq(properties.id, id)))
    .returning({ id: properties.id });
  if (!updated.length) throw new Conflict("Imóvel não encontrado.");
}
