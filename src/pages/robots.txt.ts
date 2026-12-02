import type { APIRoute } from "astro";
import { siteOrigin } from "@/lib/site";
export const GET: APIRoute = ({ locals, url }) =>
  new Response(
    locals.bindings.APP_MODE === "admin"
      ? "User-agent: *\nDisallow: /\n"
      : `User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${siteOrigin(locals.bindings, url)}/sitemap.xml\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
