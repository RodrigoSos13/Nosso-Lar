import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { images, owners, properties } from "@/lib/schema";
import { filtersSchema, slugify } from "@/lib/catalog";
import { foldSearch } from "@/lib/search.mjs";
import type { Database } from "@/lib/db";

export const published = eq(properties.publication, "PUBLISHED");
export const imageOrder = [asc(images.position), asc(images.id)] as const;
export type Property = typeof properties.$inferSelect;
export type FullProperty = Property & {
  images: (typeof images.$inferSelect)[];
  owner: typeof owners.$inferSelect;
};

const card = {
  title: properties.title,
  slug: properties.slug,
  type: properties.type,
  district: properties.district,
  city: properties.city,
  state: properties.state,
  rentCents: properties.rentCents,
  availability: properties.availability,
  bedrooms: properties.bedrooms,
  bathrooms: properties.bathrooms,
  area: properties.area,
  parking: properties.parking,
  demo: properties.demo,
};
export async function listProperties(
  db: Database,
  filters: ReturnType<typeof filtersSchema.parse>,
) {
  const { q, type, status, min, max, rooms, sort } = filters;
  const words = foldSearch(q).split(/\s+/).filter(Boolean);
  const matches = words.map((word) => sql`instr(${properties.searchText}, ${word}) > 0`);
  const rows = await db
    .select({ ...card, imageKey: images.key, imageAlt: images.alt })
    .from(properties)
    .leftJoin(
      images,
      eq(
        images.id,
        sql`(select id from property_images
      where property_id = ${properties.id} order by cover desc, position, id limit 1)`,
      ),
    )
    .where(
      and(
        published,
        type ? eq(properties.type, type) : undefined,
        status === "all" ? undefined : eq(properties.availability, status),
        min === null ? undefined : gte(properties.rentCents, min),
        max === null ? undefined : lte(properties.rentCents, max),
        rooms === null
          ? undefined
          : rooms === 3
            ? gte(properties.bedrooms, rooms)
            : eq(properties.bedrooms, rooms),
        ...matches,
      ),
    )
    .orderBy(
      ...(status === "all"
        ? [
            sql`case ${properties.availability} when 'AVAILABLE' then 0 when 'NEGOTIATING' then 1 else 2 end`,
          ]
        : []),
      sort === "price-asc"
        ? asc(properties.rentCents)
        : sort === "price-desc"
          ? desc(properties.rentCents)
          : sort === "oldest"
            ? asc(properties.publishedAt)
            : desc(properties.publishedAt),
      asc(properties.id),
    );
  return rows.map(({ imageKey, imageAlt, ...row }) => ({
    ...row,
    images: imageKey ? [{ key: imageKey, alt: imageAlt ?? row.title }] : [],
  }));
}
export type Listing = Awaited<ReturnType<typeof listProperties>>[number];

export async function findProperty(
  db: Database,
  value: string,
  by: "slug" | "id",
): Promise<FullProperty | null> {
  const condition =
    by === "slug" ? and(eq(properties.slug, value), published) : eq(properties.id, value);
  const rows = await db
    .select({ property: properties, owner: owners, image: images })
    .from(properties)
    .innerJoin(owners, eq(properties.ownerId, owners.id))
    .leftJoin(images, eq(images.propertyId, properties.id))
    .where(condition)
    .orderBy(...imageOrder);
  const first = rows[0];
  return first
    ? {
        ...first.property,
        owner: first.owner,
        images: rows.flatMap((row) => (row.image ? [row.image] : [])),
      }
    : null;
}

export function newIdentity(title: string) {
  const reference = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  return { reference, slug: `${slugify(title)}-${reference}` };
}
