import { NextRequest } from "next/server";
import { adminSession } from "@/lib/admin";
import { db } from "@/lib/db";
import { mediaKey, storage, variants, type Variant } from "@/lib/storage";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string; variant: string }> },
) {
  const { key, variant } = await context.params;
  if (!mediaKey.test(key) || !Object.hasOwn(variants, variant))
    return new Response(null, { status: 404 });
  const published = await db.propertyImage.findFirst({
    where: { key, property: { publication: "PUBLISHED" } },
    select: { id: true },
  });
  if (!published) {
    const session = await adminSession();
    if (!session || !(await db.propertyImage.findFirst({ where: { key }, select: { id: true } })))
      return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  try {
    const bytes = await storage.read(key, variant as Variant);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": variant === "social" ? "image/jpeg" : "image/webp",
        "Cache-Control": "private, no-cache, must-revalidate",
        "Content-Disposition": request.nextUrl.searchParams.has("download")
          ? `attachment; filename="nosso-lar-${key}.${variant === "social" ? "jpg" : "webp"}"`
          : "inline",
      },
    });
  } catch {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
}
