const secret = process.env.BETTER_AUTH_SECRET;
const url = new URL(process.env.BETTER_AUTH_URL ?? "");
if (url.protocol !== "https:" || url.origin !== process.env.BETTER_AUTH_URL) {
  throw new Error("BETTER_AUTH_URL precisa ser a origem HTTPS do catálogo.");
}
if (!secret || secret.length < 32 || new Set(secret).size < 12) {
  throw new Error("Defina um BETTER_AUTH_SECRET aleatório com pelo menos 32 caracteres.");
}
if (!process.env.DATABASE_URL) throw new Error("Configure DATABASE_URL antes de iniciar.");
