import { defineMiddleware } from "astro:middleware";
import { env } from "cloudflare:workers";
import { accessIdentity } from "@/lib/admin";
import type { Bindings } from "@/lib/site";

export const onRequest = defineMiddleware(async (context, next) => {
  const bindings = env as Bindings;
  context.locals.bindings = bindings;
  const path = context.url.pathname;
  const privatePath = /^\/(admin|api\/admin)(\/|$)/.test(path);
  const administrative = bindings.APP_MODE === "admin";
  const local =
    bindings.APP_MODE === "local" && ["localhost", "127.0.0.1"].includes(context.url.hostname);
  let result: Response | undefined;
  if (privatePath && !administrative && !local)
    result = new Response("Página não encontrada.", { status: 404 });
  else if (administrative || (local && (privatePath || path.startsWith("/media/")))) {
    context.locals.admin = (await accessIdentity(context.request, bindings)) ?? undefined;
    if ((administrative || privatePath) && !context.locals.admin)
      result = new Response("Acesso administrativo necessário.", { status: 401 });
    else if (
      privatePath &&
      context.request.method !== "GET" &&
      context.request.method !== "HEAD" &&
      context.request.headers.get("Origin") !== (local ? context.url.origin : bindings.ADMIN_ORIGIN)
    )
      result = new Response("Origem não permitida.", { status: 403 });
  }
  if (!result && administrative && path === "/") result = context.redirect("/admin", 302);
  const response = result ?? (await next());
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (context.url.protocol === "https:")
    headers.set("Strict-Transport-Security", "max-age=31536000");
  if (administrative || privatePath) {
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Robots-Tag", "noindex, nofollow");
  } else if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
