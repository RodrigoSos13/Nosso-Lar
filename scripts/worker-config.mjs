import { readFile, writeFile } from "node:fs/promises";

const [mode] = process.argv.slice(2);
if (!["public", "admin"].includes(mode)) throw new Error("Informe public ou admin.");
const {
  CF_D1_ID,
  CF_D1_NAME,
  CF_R2_BUCKET,
  CF_PUBLIC_WORKER,
  CF_ADMIN_WORKER,
  CF_PUBLIC_ORIGIN,
  CF_ADMIN_ORIGIN,
} = process.env;
const namePattern = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
function httpsOrigin(value) {
  const url = new URL(value || "");
  return url.origin === value && url.protocol === "https:";
}
if (
  !CF_D1_ID ||
  !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(CF_D1_ID) ||
  /^0{8}-0{4}-4000-8000-0{11}1$/.test(CF_D1_ID) ||
  ![CF_D1_NAME, CF_R2_BUCKET, CF_PUBLIC_WORKER, CF_ADMIN_WORKER].every(
    (v) => v && namePattern.test(v),
  ) ||
  CF_PUBLIC_WORKER === CF_ADMIN_WORKER ||
  CF_PUBLIC_ORIGIN === CF_ADMIN_ORIGIN ||
  !httpsOrigin(CF_PUBLIC_ORIGIN) ||
  !httpsOrigin(CF_ADMIN_ORIGIN)
)
  throw new Error("Confira os nomes, as duas origens HTTPS e o ID real do D1.");

for (const [origin, name] of [
  [CF_PUBLIC_ORIGIN, CF_PUBLIC_WORKER],
  [CF_ADMIN_ORIGIN, CF_ADMIN_WORKER],
]) {
  const host = new URL(origin).hostname;
  if (host.endsWith(".workers.dev") && !host.startsWith(name + "."))
    throw new Error("A origem workers.dev precisa começar pelo nome do Worker.");
}
const config = JSON.parse(await readFile("wrangler.json", "utf8"));
const origin = mode === "public" ? CF_PUBLIC_ORIGIN : CF_ADMIN_ORIGIN;
Object.assign(config, {
  name: mode === "public" ? CF_PUBLIC_WORKER : CF_ADMIN_WORKER,
  workers_dev: new URL(origin).hostname.endsWith(".workers.dev"),
  vars: {
    APP_MODE: mode,
    PUBLIC_ORIGIN: CF_PUBLIC_ORIGIN,
    ...(mode === "admin" ? { ADMIN_ORIGIN: CF_ADMIN_ORIGIN } : {}),
  },
  d1_databases: [
    {
      binding: "DB",
      database_id: CF_D1_ID,
      database_name: CF_D1_NAME,
      migrations_dir: "migrations",
    },
  ],
  r2_buckets: [{ binding: "PHOTOS", bucket_name: CF_R2_BUCKET }],
});
if (!config.workers_dev)
  config.routes = [{ pattern: new URL(origin).hostname, custom_domain: true }];
await writeFile(".wrangler.deploy.json", JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
