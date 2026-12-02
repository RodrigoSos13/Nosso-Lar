import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { seedDemo } from "./local-data.mjs";

const root = resolve("dist/server");
const config = JSON.parse(await readFile(resolve(root, "wrangler.json"), "utf8"));
const mode = process.env.TEST_WORKER_MODE || "local";
const port = Number(process.env.TEST_WORKER_PORT || 3100);
const entry = resolve(root, config.main);
const modules = [
  entry,
  ...(await readdir(root, { recursive: true }))
    .filter((file) => file.endsWith(".mjs") && resolve(root, file) !== entry)
    .map((file) => resolve(root, file)),
].map((path) => ({ type: "ESModule", path }));
const options = convertV4MiniflareOptions({
  modules,
  modulesRoot: root,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  cf: false,
  host: "127.0.0.1",
  port,
  d1Databases: { DB: "nosso-lar-browser-db" },
  r2Buckets: { PHOTOS: "nosso-lar-browser-photos" },
  assets: { directory: resolve(root, config.assets.directory), binding: config.assets.binding },
  bindings: {
    APP_MODE: mode,
    PUBLIC_ORIGIN: `http://localhost:${port}`,
    ACCESS_ISSUER: "https://local.example.test",
    ACCESS_AUDIENCE: "nosso-lar-local-test",
    ACCESS_EMAILS: "browser@example.test",
    LOCAL_ACCESS_JWK: process.env.LOCAL_ACCESS_JWK ?? "",
  },
});
options.workers[0].config.assets.hasUserWorker = true;
const mf = new Miniflare(options);
try {
  const db = await mf.getD1Database("DB");
  await seedDemo(db, await mf.getR2Bucket("PHOTOS"));
  console.log(`Worker local em http://localhost:${port}`);
  await new Promise((resolve) => {
    process.once("SIGINT", resolve);
    process.once("SIGTERM", resolve);
  });
} finally {
  await mf.dispose();
}
