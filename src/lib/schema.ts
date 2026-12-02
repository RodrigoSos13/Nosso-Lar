import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const owners = sqliteTable("owners", {
  id: text().primaryKey(),
  name: text().notNull(),
  whatsapp: text().notNull().unique(),
  contact: text(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const properties = sqliteTable(
  "properties",
  {
    id: text().primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => owners.id),
    title: text().notNull(),
    slug: text().notNull().unique(),
    reference: text().notNull().unique(),
    description: text().notNull(),
    type: text({ enum: ["HOUSE", "APARTMENT", "STUDIO", "OTHER"] }).notNull(),
    rentCents: integer("rent_cents").notNull(),
    depositCents: integer("deposit_cents"),
    address: text(),
    district: text().notNull(),
    city: text().notNull(),
    state: text().notNull(),
    postalCode: text("postal_code"),
    showAddress: integer("show_address", { mode: "boolean" }).notNull().default(false),
    area: integer(),
    bedrooms: integer().notNull(),
    bathrooms: integer().notNull(),
    parking: integer().notNull().default(0),
    features: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    utilities: text(),
    terms: text(),
    demo: integer({ mode: "boolean" }).notNull().default(false),
    availability: text({ enum: ["AVAILABLE", "NEGOTIATING", "RENTED"] })
      .notNull()
      .default("AVAILABLE"),
    publication: text({ enum: ["DRAFT", "PUBLISHED", "ARCHIVED"] })
      .notNull()
      .default("DRAFT"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    publishedAt: text("published_at"),
    searchText: text("search_text").notNull(),
    mediaRevision: integer("media_revision").notNull().default(0),
  },
  (t) => [
    index("public_date").on(t.publication, t.availability, t.publishedAt),
    index("public_price").on(t.publication, t.rentCents),
    index("property_owner").on(t.ownerId),
    check("property_type", sql`${t.type} in ('HOUSE','APARTMENT','STUDIO','OTHER')`),
    check("property_availability", sql`${t.availability} in ('AVAILABLE','NEGOTIATING','RENTED')`),
    check(
      "property_publication",
      sql`${t.publication} in ('DRAFT','PUBLISHED','ARCHIVED') and (${t.publication} <> 'PUBLISHED' or ${t.publishedAt} is not null)`,
    ),
    check(
      "property_numbers",
      sql`${t.rentCents} > 0 and coalesce(${t.depositCents},0) >= 0 and coalesce(${t.area},1) > 0 and ${t.bedrooms} >= 0 and ${t.bathrooms} >= 0 and ${t.parking} >= 0`,
    ),
  ],
);

export const images = sqliteTable(
  "property_images",
  {
    id: text().primaryKey(),
    propertyId: text("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    key: text().notNull(),
    alt: text().notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
    bytes: integer().notNull(),
    position: integer().notNull(),
    cover: integer({ mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("image_position").on(t.propertyId, t.position),
    index("image_key").on(t.key),
    uniqueIndex("image_cover")
      .on(t.propertyId)
      .where(sql`${t.cover} = 1`),
    check(
      "image_numbers",
      sql`${t.width} > 0 and ${t.height} > 0 and ${t.bytes} > 0 and ${t.position} >= 0`,
    ),
  ],
);
