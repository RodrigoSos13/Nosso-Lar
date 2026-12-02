export interface Bindings {
  DB: D1Database;
  PHOTOS: R2Bucket;
  APP_MODE?: string;
  PUBLIC_ORIGIN?: string;
  ADMIN_ORIGIN?: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUDIENCE?: string;
  ACCESS_EMAILS?: string;
  LOCAL_ACCESS_JWK?: string;
}
export function siteOrigin(env: Bindings, url: URL) {
  return env.PUBLIC_ORIGIN || url.origin;
}
