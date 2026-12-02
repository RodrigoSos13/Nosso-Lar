import { db } from "@/lib/db";
import { filtersSchema, slugify } from "@/lib/catalog";
import type { Prisma } from "@/generated/prisma/client";
import { randomUUID } from "node:crypto";

export const publicWhere = { publication: "PUBLISHED" } as const;
export const imageOrder = [
  { position: "asc" },
  { id: "asc" },
] satisfies Prisma.PropertyImageOrderByWithRelationInput[];
export const propertyInclude = {
  images: { orderBy: imageOrder },
  owner: true,
} satisfies Prisma.PropertyInclude;
export type FullProperty = Prisma.PropertyGetPayload<{ include: typeof propertyInclude }>;
export const listingSelect = {
  title: true,
  slug: true,
  type: true,
  district: true,
  city: true,
  state: true,
  rentCents: true,
  availability: true,
  bedrooms: true,
  bathrooms: true,
  area: true,
  parking: true,
  demo: true,
  images: {
    select: { key: true, alt: true, cover: true },
    orderBy: [{ cover: "desc" }, ...imageOrder],
    take: 1,
  },
} satisfies Prisma.PropertySelect;
export type Listing = Prisma.PropertyGetPayload<{ select: typeof listingSelect }>;

export function listProperties(filters: ReturnType<typeof filtersSchema.parse>) {
  const { q, type, status, min, max, rooms, sort } = filters;
  const matches = q
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({
      OR: ["title", "district", "city", "state", "address"].map((field) =>
        field === "address"
          ? { showAddress: true, address: { contains: word, mode: "insensitive" as const } }
          : { [field]: { contains: word, mode: "insensitive" as const } },
      ),
    }));
  const order: Prisma.PropertyOrderByWithRelationInput[] = [
    ...(status === "all" ? [{ availability: "asc" as const }] : []),
    sort === "price-asc"
      ? { rentCents: "asc" }
      : sort === "price-desc"
        ? { rentCents: "desc" }
        : { publishedAt: sort === "oldest" ? "asc" : "desc" },
    { id: "asc" },
  ];
  return db.property.findMany({
    where: {
      ...publicWhere,
      type,
      availability: status === "all" ? undefined : status,
      rentCents: { gte: min ?? undefined, lte: max ?? undefined },
      bedrooms: rooms === null ? undefined : rooms === 3 ? { gte: 3 } : rooms,
      AND: matches,
    },
    orderBy: order,
    select: listingSelect,
  });
}

export function findPublished(slug: string) {
  return db.property.findUnique({ where: { slug, ...publicWhere }, include: propertyInclude });
}

export function newIdentity(title: string) {
  const reference = randomUUID().slice(0, 8);
  return { reference, slug: `${slugify(title)}-${reference}` };
}
