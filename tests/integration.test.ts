import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { propertyInput, filtersSchema } from "@/lib/catalog";
import { database } from "@/lib/db";
import { listProperties, findProperty } from "@/lib/properties";
import {
  saveProperty,
  changeStatus,
  attachPhoto,
  duplicateProperty,
  updatePhotos,
} from "@/lib/admin-properties";
import { cleanJpeg } from "@/lib/storage";
import { accessIdentity } from "@/lib/admin";
import { validForm } from "./fixtures";

describe("integração com D1 local", () => {
  let mf: Miniflare;
  let db: D1Database;
  beforeAll(async () => {
    mf = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: "export default {fetch:()=>new Response(null)}",
        cf: false,
        d1Databases: { DB: "integration" },
      }),
    );
    db = (await mf.getD1Database("DB")) as unknown as D1Database;
    const schema = await readFile("migrations/0001_catalog.sql", "utf8");
    await db.batch(
      schema
        .split(";")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => db.prepare(x)),
    );
  });
  afterAll(async () => {
    await mf?.dispose();
  });
  it("preserva vínculos, ordenação, capa, visibilidade e URL ao mudar publicação", async () => {
    const draft = await saveProperty(db, propertyInput.parse(validForm));
    const internal = await findProperty(database(db), draft, "id");
    expect(internal).toBeTruthy();
    expect(await findProperty(database(db), internal!.slug, "slug")).toBeNull();
    await saveProperty(
      db,
      propertyInput.parse({
        ...validForm,
        title: "Casa publicada em São José",
        publication: "PUBLISHED",
      }),
      draft,
    );
    expect((await findProperty(database(db), internal!.slug, "slug"))?.title).toBe(
      "Casa publicada em São José",
    );
    expect(
      await listProperties(database(db), filtersSchema.parse({ q: validForm.address })),
    ).toHaveLength(0);
    expect(await listProperties(database(db), filtersSchema.parse({ q: "SAO JOSÉ" }))).toHaveLength(
      1,
    );
    const first = await attachPhoto(db, draft, {
      key: crypto.randomUUID(),
      width: 100,
      height: 100,
      bytes: 200,
    });
    const second = await attachPhoto(db, draft, {
      key: crypto.randomUUID(),
      width: 100,
      height: 100,
      bytes: 200,
    });
    await updatePhotos(
      db,
      draft,
      [
        { id: second.id, alt: "Sala" },
        { id: first.id, alt: "Frente" },
      ],
      [],
      second.id,
    );
    const copy = await duplicateProperty(db, draft);
    const copied = await findProperty(database(db), copy, "id");
    expect(copied?.images.map(({ key, cover }) => ({ key, cover }))).toEqual([
      { key: second.key, cover: true },
      { key: first.key, cover: false },
    ]);
    expect(copied?.publication).toBe("DRAFT");
    await changeStatus(database(db), draft, { availability: "RENTED" });
    expect((await findProperty(database(db), internal!.slug, "slug"))?.availability).toBe("RENTED");
    await changeStatus(database(db), draft, { publication: "DRAFT" });
    expect(await findProperty(database(db), internal!.slug, "slug")).toBeNull();
  });
});

it("remove APP/EXIF de JPEG baseline e rejeita truncamento e resíduos", async () => {
  const source = await sharp({
    create: { width: 32, height: 32, channels: 3, background: "green" },
  })
    .withExif({ IFD0: { Artist: "private-tag" } })
    .jpeg()
    .toBuffer();
  expect(source.includes("private-tag")).toBe(true);
  const result = cleanJpeg(source, 64);
  expect(Buffer.from(result.bytes).includes("private-tag")).toBe(false);
  expect((await sharp(result.bytes).metadata()).width).toBe(32);
  expect(() => cleanJpeg(source.subarray(0, -2), 64)).toThrow();
  expect(() => cleanJpeg(Buffer.concat([source, Buffer.from("resíduo")]), 64)).toThrow();
  expect(() => cleanJpeg(source, 16)).toThrow();
});

it("confere assinatura, expiração, emissor, audiência e identidade do Access", async () => {
  const key = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const issuer = "https://local.example.test";
  const base = {
    APP_MODE: "local",
    ACCESS_ISSUER: issuer,
    ACCESS_AUDIENCE: "admin",
    ACCESS_EMAILS: "autorizado@example.test",
    LOCAL_ACCESS_JWK: JSON.stringify(key.publicKey.export({ format: "jwk" })),
  };
  const env = base as import("@/lib/site").Bindings;
  const since = Math.floor(Date.now() / 1000);
  async function token({
    mail = "autorizado@example.test",
    iss = issuer,
    aud = "admin",
    exp = since + 60,
  } = {}) {
    return new SignJWT({ email: mail })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(iss)
      .setAudience(aud)
      .setSubject("id")
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key.privateKey);
  }
  const get = (value: string, host = "localhost") =>
    accessIdentity(
      new Request(`http://${host}/admin`, { headers: { "Cf-Access-Jwt-Assertion": value } }),
      env,
    );
  expect(await get(await token())).toEqual({ email: "autorizado@example.test" });
  expect(await get(await token({ mail: "outro@example.test" }))).toBeNull();
  expect(await get(await token({ aud: "outro" }))).toBeNull();
  expect(await get(await token({ iss: "https://outro.example.test" }))).toBeNull();
  expect(await get(await token({ exp: since - 60 }))).toBeNull();
  expect(await get((await token()).slice(0, -4) + "AAAA")).toBeNull();
  expect(await get(await token(), "public.example.test")).toBeNull();
});
