import type { APIRoute } from "astro";
import { and, eq } from "drizzle-orm";
import { database } from "@/lib/db";
import { properties } from "@/lib/schema";
import { siteOrigin } from "@/lib/site";
const xml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const GET: APIRoute = async ({ locals, url }) => {
  const origin = siteOrigin(locals.bindings, url);
  const rows = await database(locals.bindings.DB)
    .select({ slug: properties.slug, updatedAt: properties.updatedAt })
    .from(properties)
    .where(and(eq(properties.publication, "PUBLISHED"), eq(properties.demo, false)));
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${xml(origin)}/</loc></url>${rows.map((row) => `<url><loc>${xml(new URL(`/imoveis/${row.slug}`, origin).href)}</loc><lastmod>${xml(row.updatedAt)}</lastmod></url>`).join("")}</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
