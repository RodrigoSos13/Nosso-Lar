export const siteUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
export const absoluteUrl = (path: string) => new URL(path, siteUrl).href;
