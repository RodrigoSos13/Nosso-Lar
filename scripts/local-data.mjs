import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { searchText } from "../src/lib/search.mjs";

async function schemaStatements(db) {
  const migration = await readFile(
    new URL("../migrations/0001_catalog.sql", import.meta.url),
    "utf8",
  );
  // All statements in this migration have no embedded semicolons.
  return migration
    .split(";")
    .map((sql) => sql.trim())
    .filter(Boolean)
    .map((sql) => db.prepare(sql));
}

export async function jpegVariants(file) {
  const variantSizes = { thumb: 480, card: 900, full: 1920, social: 1200 };
  const entries = await Promise.all(
    Object.entries(variantSizes).map(async ([name, width]) => {
      const source = sharp(file, { limitInputPixels: 40_000_000 })
        .autoOrient()
        .flatten({ background: "#f7f6f2" });
      const image =
        name === "social"
          ? source.resize(width, 630, { fit: "cover" })
          : source.resize({ width, height: width, fit: "inside", withoutEnlargement: true });
      return [name, await image.jpeg({ quality: 74 }).toBuffer({ resolveWithObject: true })];
    }),
  );
  return Object.fromEntries(entries);
}

export async function seedDemo(db, bucket) {
  const stamp = "2026-01-01T00:00:00.000Z";
  const values = [
    {
      id: "00000000-0000-4000-8000-000000000101",
      slug: "casa-com-jardim",
      title: "Casa térrea com jardim",
      type: "HOUSE",
      district: "Centro",
      photos: [0, 1],
    },
    {
      id: "00000000-0000-4000-8000-000000000102",
      slug: "apartamento-com-varanda",
      title: "Apartamento com varanda",
      type: "APARTMENT",
      district: "Bela Vista",
      photos: [2],
    },
    {
      id: "00000000-0000-4000-8000-000000000103",
      slug: "kitnet-itaituba",
      title: "Kitnet no centro",
      type: "STUDIO",
      district: "Centro",
      photos: [3],
    },
  ];
  const statements = [
    db
      .prepare("insert into owners(id,name,whatsapp,created_at,updated_at) values(?,?,?,?,?)")
      .bind("demo-owner", "Demonstração", "5593999990000", stamp, stamp),
  ];
  for (const item of values) {
    statements.push(
      db
        .prepare(
          `insert into properties
      (id,owner_id,title,slug,reference,description,type,rent_cents,district,city,state,bedrooms,bathrooms,demo,created_at,updated_at,published_at,publication,search_text)
      values(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,'PUBLISHED',?)`,
        )
        .bind(
          item.id,
          "demo-owner",
          item.title,
          item.slug,
          item.id,
          "Imóvel fictício de demonstração.",
          item.type,
          125000,
          item.district,
          "Itaituba",
          "PA",
          2,
          1,
          stamp,
          stamp,
          stamp,
          searchText({ ...item, city: "Itaituba", state: "PA" }),
        ),
    );
    for (const [index, sample] of item.photos.entries()) {
      const key = crypto.randomUUID();
      const files = await jpegVariants(
        await readFile(new URL(`../public/demo/property-${sample}.webp`, import.meta.url)),
      );
      for (const [name, file] of Object.entries(files))
        await bucket.put(`photos/${key}/${name}.jpg`, file.data, {
          httpMetadata: { contentType: "image/jpeg" },
        });
      statements.push(
        db
          .prepare(
            `insert into property_images
        (id,property_id,key,alt,width,height,bytes,position,cover,created_at) values(?,?,?,?,?,?,?,?,?,?)`,
          )
          .bind(
            crypto.randomUUID(),
            item.id,
            key,
            `Foto ${index + 1} de ${item.title}`,
            files.full.info.width,
            files.full.info.height,
            Object.values(files).reduce((sum, file) => sum + file.info.size, 0),
            index,
            index === 0 ? 1 : 0,
            stamp,
          ),
      );
    }
  }
  await db.batch([...(await schemaStatements(db)), ...statements]);
}
