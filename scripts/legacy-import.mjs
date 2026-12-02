import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { searchText } from "../src/lib/search.mjs";
import { jpegVariants } from "./local-data.mjs";

const [source, legacyMedia, destination] = process.argv.slice(2);
if (!source || !legacyMedia || !destination)
  throw new Error("Informe: export.json mídia-legada diretório-novo");
const { owners, properties, images } = JSON.parse(await readFile(source, "utf8"));
if (![owners, properties, images].every(Array.isArray))
  throw new Error("Exportação PostgreSQL inválida.");
const root = resolve(destination);
await mkdir(root, { mode: 0o700 }); // Refuse to reuse an existing staging directory.
await mkdir(resolve(root, "photos"), { mode: 0o700 });
const snake = (name) => name.replace(/[A-Z]/g, (char) => "_" + char.toLowerCase());
const normalize = (name, value) => {
  if (value == null) return null;
  if (["createdAt", "updatedAt", "publishedAt"].includes(name)) {
    // PostgreSQL TIMESTAMP columns in the original app are UTC without an offset.
    return new Date(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z").toISOString();
  }
  if (typeof value === "boolean") return Number(value);
  return Array.isArray(value) ? JSON.stringify(value) : value;
};
const literal = (value) => {
  if (value === null) return "NULL";
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  if (typeof value !== "string" || value.includes("\0"))
    throw new Error("Campo não representável em SQL do D1.");
  return "'" + value.replaceAll("'", "''") + "'";
};
function statement(table, fields, row) {
  return `INSERT INTO ${table} (${fields.map(snake).join(",")}) VALUES (${fields.map((name) => literal(normalize(name, row[name]))).join(",")});`;
}
const inserts = [];
for (const owner of owners)
  inserts.push(
    statement("owners", ["id", "name", "whatsapp", "contact", "createdAt", "updatedAt"], owner),
  );
const columns = [
  "id",
  "ownerId",
  "title",
  "slug",
  "reference",
  "description",
  "type",
  "rentCents",
  "depositCents",
  "address",
  "district",
  "city",
  "state",
  "postalCode",
  "showAddress",
  "area",
  "bedrooms",
  "bathrooms",
  "parking",
  "features",
  "utilities",
  "terms",
  "demo",
  "availability",
  "publication",
  "createdAt",
  "updatedAt",
  "publishedAt",
  "searchText",
];
for (const property of properties)
  inserts.push(statement("properties", columns, { ...property, searchText: searchText(property) }));
const processed = new Map();
for (const photo of images) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(photo.key))
    throw new Error("Chave de mídia inválida.");
  let figures = processed.get(photo.key);
  if (!figures) {
    const files = await jpegVariants(await readFile(resolve(legacyMedia, photo.key, "full.webp")));
    const output = resolve(root, "photos", photo.key);
    await mkdir(output, { mode: 0o700 });
    for (const [name, file] of Object.entries(files))
      await writeFile(resolve(output, name + ".jpg"), file.data, { mode: 0o600 });
    figures = {
      width: files.full.info.width,
      height: files.full.info.height,
      bytes: Object.values(files).reduce((n, f) => n + f.info.size, 0),
    };
    processed.set(photo.key, figures);
  }
  inserts.push(
    statement(
      "property_images",
      [
        "id",
        "propertyId",
        "key",
        "alt",
        "width",
        "height",
        "bytes",
        "position",
        "cover",
        "createdAt",
      ],
      { ...photo, ...figures },
    ),
  );
}
await writeFile(resolve(root, "catalog.sql"), inserts.join("\n") + "\n", {
  mode: 0o600,
  flag: "wx",
});
console.log(
  `${owners.length} proprietários, ${properties.length} imóveis, ${images.length} referências e ${processed.size} conjuntos de fotos preparados.`,
);
