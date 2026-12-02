import "dotenv/config";
import { readdir, stat, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { db } from "@/lib/db";
import { mediaKey, mediaRoot, storage } from "@/lib/storage";
const apply = process.argv.includes("--apply");
const cutoff = Date.now() - 24 * 60 * 60 * 1000;
try {
  for (const entry of await readdir(mediaRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pending = entry.name.endsWith(".pending");
    const key = pending ? entry.name.slice(0, -8) : entry.name;
    if (!mediaKey.test(key)) continue;
    const path = resolve(mediaRoot, entry.name);
    if ((await stat(path)).mtimeMs >= cutoff) continue;
    if (await db.propertyImage.findFirst({ where: { key }, select: { id: true } })) continue;
    console.log(`${apply ? "Removendo" : "Órfão"}: ${entry.name}`);
    if (apply) {
      if (pending) await rm(path, { recursive: true, force: true });
      else await storage.remove(key);
    }
  }
} finally {
  await db.$disconnect();
}
