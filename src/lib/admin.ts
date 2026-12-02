import { createRemoteJWKSet, importJWK, jwtVerify } from "jose";
import type { Bindings } from "@/lib/site";

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let jwksIssuer: string | undefined;

export async function accessIdentity(request: Request, env: Bindings) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const { ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: audience, ACCESS_EMAILS: allowed } = env;
  if (!issuer || !audience || !allowed || !token || token.length > 8192) return null;
  const requestUrl = new URL(request.url);
  try {
    const local =
      env.APP_MODE === "local" && ["localhost", "127.0.0.1"].includes(requestUrl.hostname);
    const url = new URL(issuer);
    if (url.origin !== issuer || url.protocol !== "https:") return null;
    if (!local && !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(url.hostname)) return null;
    if (!local && requestUrl.origin !== env.ADMIN_ORIGIN) return null;
    let payload;
    const options = {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "iat", "email"],
    };
    if (local && env.LOCAL_ACCESS_JWK) {
      ({ payload } = await jwtVerify(
        token,
        await importJWK(JSON.parse(env.LOCAL_ACCESS_JWK), "RS256"),
        options,
      ));
    } else {
      if (!jwks || jwksIssuer !== issuer) {
        jwks = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer), {
          timeoutDuration: 3000,
        });
        jwksIssuer = issuer;
      }
      ({ payload } = await jwtVerify(token, jwks, options));
    }
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !allowed.split(",").some((value) => value.trim().toLowerCase() === email))
      return null;
    return { email };
  } catch {
    return null;
  }
}
