import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const properties = await db.property.findMany({
    where: { publication: "PUBLISHED", demo: false },
    select: { slug: true, updatedAt: true },
  });
  return [
    { url: absoluteUrl("/") },
    ...properties.map(({ slug, updatedAt }) => ({
      url: absoluteUrl(`/imoveis/${slug}`),
      lastModified: updatedAt,
    })),
  ];
}
