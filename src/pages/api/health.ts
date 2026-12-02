import type { APIRoute } from "astro";
export const GET: APIRoute = async ({ locals }) => {
  try {
    await locals.bindings.DB.prepare("SELECT id FROM properties LIMIT 1").first();
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
};
