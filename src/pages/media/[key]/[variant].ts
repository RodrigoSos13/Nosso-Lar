import type { APIRoute } from "astro";
import { and, eq } from "drizzle-orm";
import { database } from "@/lib/db";
import { mediaKey, photoObject, variants, type Variant } from "@/lib/media-format";
import { images, properties } from "@/lib/schema";

export const GET: APIRoute = async ({ locals, params, request, url }) => {
  const { key, variant } = params;
  if (!key || !variant || !mediaKey.test(key) || !Object.hasOwn(variants, variant))
    return new Response(null, { status: 404 });
  const db = database(locals.bindings.DB);
  const admin = Boolean(locals.admin);
  const [record] = await db
    .select({ id: images.id })
    .from(images)
    .innerJoin(properties, eq(properties.id, images.propertyId))
    .where(and(eq(images.key, key), admin ? undefined : eq(properties.publication, "PUBLISHED")))
    .limit(1);
  if (!record) return new Response(null, { status: 404 });
  const objectKey = photoObject(key, variant as Variant);
  const edgeCache = !admin ? (caches as CacheStorage & { default?: Cache }).default : undefined;
  const cacheKey = new Request(new URL(`/_media-bytes/${objectKey}`, url.origin));
  const cached = await edgeCache?.match(cacheKey);
  const object = cached ? null : await locals.bindings.PHOTOS.get(objectKey);
  if (!cached && !object) return new Response(null, { status: 404 });
  const etag = cached?.headers.get("ETag") ?? object?.httpEtag ?? "";
  const headers = new Headers({
    "Content-Type": "image/jpeg",
    "Cache-Control": admin ? "private, no-store" : "private, no-cache",
    ETag: etag,
  });
  if (url.searchParams.has("download"))
    headers.set("Content-Disposition", `attachment; filename="nosso-lar-${key}.jpg"`);
  if (request.headers.get("If-None-Match") === etag)
    return new Response(null, { status: 304, headers });
  const response = new Response(cached?.body ?? object?.body, { headers });
  if (edgeCache && !cached) {
    const copy = response.clone();
    await edgeCache
      .put(
        cacheKey,
        new Response(copy.body, {
          headers: { ETag: etag, "Cache-Control": "public, max-age=86400" },
        }),
      )
      .catch(() => {});
  }
  return response;
};
