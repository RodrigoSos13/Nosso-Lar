import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth-config";

export async function adminSession() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user.role === "admin" ? session : null;
}

export async function requireAdmin() {
  const session = await adminSession();
  if (!session) redirect("/admin/login");
  return session;
}
