import { db } from "@/lib/db";
import { newIdentity, imageOrder } from "@/lib/properties";
import { propertyInput } from "@/lib/catalog";
import { maxPhotos } from "@/lib/storage";
import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";

export async function lockProperty(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Property" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw new Error("Imóvel não encontrado.");
}

export async function saveProperty(values: z.output<typeof propertyInput>, id?: string) {
  const { ownerName, whatsapp, ...data } = values;
  return db.$transaction(async (tx) => {
    if (id) await lockProperty(tx, id);
    const owner = await tx.owner.upsert({
      where: { whatsapp },
      update: { name: ownerName },
      create: { name: ownerName, whatsapp },
    });
    if (!id)
      return tx.property.create({
        data: {
          ...data,
          ...newIdentity(data.title),
          ownerId: owner.id,
          publishedAt: data.publication === "PUBLISHED" ? new Date() : null,
        },
      });
    const current = await tx.property.findUniqueOrThrow({
      where: { id },
      select: { publication: true, publishedAt: true },
    });
    return tx.property.update({
      where: { id },
      data: {
        ...data,
        ownerId: owner.id,
        publishedAt:
          data.publication === "PUBLISHED" && current.publication !== "PUBLISHED"
            ? new Date()
            : current.publishedAt,
      },
    });
  });
}

export function duplicateProperty(id: string) {
  return db.$transaction(async (tx) => {
    await lockProperty(tx, id);
    const {
      id: _id,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      publishedAt: _publishedAt,
      images,
      ...data
    } = await tx.property.findUniqueOrThrow({
      where: { id },
      include: { images: { orderBy: imageOrder } },
    });
    const title = (data.title.slice(0, 90) + " (cópia)").trim();
    return tx.property.create({
      data: {
        ...data,
        ...newIdentity(title),
        title,
        publication: "DRAFT",
        images: {
          create: images.map(({ key, alt, width, height, bytes, position, cover }) => ({
            key,
            alt,
            width,
            height,
            bytes,
            position,
            cover,
          })),
        },
      },
    });
  });
}

export function addPhoto(
  id: string,
  asset: { key: string; width: number; height: number; bytes: number },
  alt?: string,
) {
  return db.$transaction(async (tx) => {
    await lockProperty(tx, id);
    const { title, images } = await tx.property.findUniqueOrThrow({
      where: { id },
      select: { title: true, images: { select: { position: true } } },
    });
    if (images.length >= maxPhotos) throw new Error("Limite de 24 fotos por imóvel.");
    const position = Math.max(-1, ...images.map((photo) => photo.position)) + 1;
    const result = await tx.propertyImage.create({
      data: {
        ...asset,
        propertyId: id,
        alt: alt || `Foto ${position + 1} de ${title}`,
        position,
        cover: images.length === 0,
      },
    });
    await tx.property.update({ where: { id }, data: { updatedAt: new Date() } });
    return result;
  });
}

export function updatePhotos(
  id: string,
  photos: { id: string; alt: string }[],
  removed: string[],
  cover: string | null,
) {
  return db.$transaction(async (tx) => {
    await lockProperty(tx, id);
    const existing = await tx.propertyImage.findMany({
      where: { propertyId: id },
      select: { id: true },
    });
    const submitted = new Set([...photos.map((item) => item.id), ...removed]);
    if (
      submitted.size !== photos.length + removed.length ||
      existing.length !== submitted.size ||
      existing.some((photo) => !submitted.has(photo.id))
    )
      throw new Error("As fotos foram alteradas em outra sessão. Recarregue a página.");
    if (photos.length === 0 ? cover !== null : !photos.some((photo) => photo.id === cover))
      throw new Error("Selecione uma imagem de capa.");
    await tx.propertyImage.deleteMany({ where: { propertyId: id, id: { in: removed } } });
    await tx.propertyImage.updateMany({
      where: { propertyId: id, cover: true },
      data: { cover: false },
    });
    for (const [position, photo] of photos.entries()) {
      await tx.propertyImage.update({
        where: { id: photo.id },
        data: { alt: photo.alt, position, cover: photo.id === cover },
      });
    }
    await tx.property.update({ where: { id }, data: { updatedAt: new Date() } });
  });
}
