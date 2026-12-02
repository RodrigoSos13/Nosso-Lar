import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { propertyInput, filtersSchema } from "@/lib/catalog";
import { validForm } from "./fixtures";

const { TEST_DATABASE_URL } = process.env;
describe.skipIf(!TEST_DATABASE_URL)("integração com PostgreSQL e armazenamento", () => {
  let db: typeof import("@/lib/db").db;
  let properties: typeof import("@/lib/properties");
  let management: typeof import("@/lib/admin-properties");
  let storage: typeof import("@/lib/storage").storage;
  let auth: ReturnType<typeof import("@/lib/auth-config").getAuth>;
  let path: string;
  const ownerPhone = validForm.whatsapp;
  const adminId = randomUUID();
  const adminEmail = `integration-${adminId}@example.test`;
  const password = randomUUID();
  const ids: string[] = [];
  beforeAll(async () => {
    path = await mkdtemp(join(tmpdir(), "nosso-lar-media-"));
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.MEDIA_ROOT = path;
    process.env.BETTER_AUTH_SECRET ??= randomUUID() + randomUUID();
    process.env.BETTER_AUTH_URL = "http://localhost:3000";
    ({ db } = await import("@/lib/db"));
    properties = await import("@/lib/properties");
    management = await import("@/lib/admin-properties");
    ({ storage } = await import("@/lib/storage"));
    auth = (await import("@/lib/auth-config")).getAuth();
  });
  afterAll(async () => {
    if (db) {
      const owners = await db.property.findMany({
        where: { id: { in: ids } },
        select: { ownerId: true },
      });
      await db.property.deleteMany({ where: { id: { in: ids } } });
      await db.owner.deleteMany({
        where: { id: { in: owners.map((owner) => owner.ownerId) }, properties: { none: {} } },
      });
      await db.user.deleteMany({ where: { id: adminId } });
      await db.$disconnect();
    }
    if (path) await rm(path, { recursive: true, force: true });
  });
  it("cria, edita, publica, muda disponibilidade, mantém URL e despublica", async () => {
    const draft = await management.saveProperty(
      propertyInput.parse({
        ...validForm,
        title: `Casa integração ${randomUUID()}`,
        whatsapp: ownerPhone,
      }),
    );
    ids.push(draft.id);
    expect(await properties.findPublished(draft.slug)).toBeNull();
    const published = await management.saveProperty(
      propertyInput.parse({ ...validForm, title: "Casa atualizada", publication: "PUBLISHED" }),
      draft.id,
    );
    expect(published.slug).toBe(draft.slug);
    expect((await properties.findPublished(draft.slug))?.title).toBe("Casa atualizada");
    expect(
      await properties.listProperties(filtersSchema.parse({ q: validForm.address })),
    ).toHaveLength(0);
    await management.saveProperty(
      propertyInput.parse({ ...validForm, publication: "PUBLISHED", availability: "RENTED" }),
      draft.id,
    );
    expect((await properties.findPublished(draft.slug))?.availability).toBe("RENTED");
    expect(
      (await properties.listProperties(filtersSchema.parse({ q: validForm.title }))).some(
        (item) => item.slug === draft.slug,
      ),
    ).toBe(false);
    await management.saveProperty(propertyInput.parse(validForm), draft.id);
    expect(await properties.findPublished(draft.slug)).toBeNull();
  });
  it("otimiza fotos, persiste ordem e capa e mantém arquivos compartilhados na duplicação", async () => {
    const draft = await management.saveProperty(propertyInput.parse(validForm));
    ids.push(draft.id);
    await expect(storage.put(Buffer.from("imagem inválida"))).rejects.toThrow();
    const first = await management.addPhoto(
      draft.id,
      await storage.put(await readFile("public/demo/property-0.webp")),
    );
    const second = await management.addPhoto(
      draft.id,
      await storage.put(await readFile("public/demo/property-1.webp")),
    );
    await management.updatePhotos(
      draft.id,
      [
        { id: second.id, alt: "Sala" },
        { id: first.id, alt: "Fachada" },
      ],
      [],
      second.id,
    );
    const clone = await management.duplicateProperty(draft.id);
    ids.push(clone.id);
    const images = await db.propertyImage.findMany({
      where: { propertyId: clone.id },
      orderBy: { position: "asc" },
    });
    expect(clone.publication).toBe("DRAFT");
    expect(images.map((photo) => [photo.key, photo.cover])).toEqual([
      [second.key, true],
      [first.key, false],
    ]);
    expect((await storage.read(second.key, "social")).subarray(0, 2)).toEqual(
      Buffer.from([255, 216]),
    );
    await expect(storage.read("../invalid", "full")).rejects.toThrow();
  });
  it("autentica o administrador e bloqueia cadastro anônimo", async () => {
    await db.user.create({
      data: {
        id: adminId,
        name: "Administrador teste",
        email: adminEmail,
        role: "admin",
        emailVerified: true,
        accounts: {
          create: {
            id: randomUUID(),
            providerId: "credential",
            accountId: adminId,
            password: await hashPassword(password),
          },
        },
      },
    });
    const base = "http://localhost:3000";
    function request(endpoint: string, data: Record<string, string>) {
      return auth.handler(
        new Request(base + "/api/auth/" + endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: base,
            "x-forwarded-for": "192.0.2.14",
          },
          body: JSON.stringify(data),
        }),
      );
    }
    expect(
      (await request("sign-up/email", { email: "unknown@example.test", name: "Anônimo", password }))
        .ok,
    ).toBe(false);
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
    expect((await request("sign-in/email", { email: adminEmail, password: "incorreta" })).ok).toBe(
      false,
    );
    const result = await request("sign-in/email", { email: adminEmail, password });
    expect(result.status).toBe(200);
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: result.headers.getSetCookie()[0].split(";")[0] }),
    });
    expect(session?.user.role).toBe("admin");
  });
});
