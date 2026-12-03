import type { ActionState } from "@/lib/admin-http";
export type { ActionState };
const fields = [
  "title",
  "description",
  "type",
  "district",
  "city",
  "state",
  "address",
  "postalCode",
  "showAddress",
  "rentCents",
  "depositCents",
  "area",
  "bedrooms",
  "bathrooms",
  "parking",
  "features",
  "utilities",
  "terms",
  "ownerName",
  "whatsapp",
  "availability",
  "publication",
] as const;

async function send(
  type: "property" | "manage" | "photos",
  id: string | null,
  payload: unknown,
  navigate = true,
): Promise<ActionState> {
  try {
    const response = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, payload }),
    });
    if (response.redirected || response.status === 401 || response.status === 403)
      return {
        message: "Sessão administrativa indisponível. Recarregue a página e autentique-se.",
      };
    const result: ActionState = await response.json();
    if (navigate && result.destination?.startsWith("/admin"))
      window.location.assign(result.destination);
    return result;
  } catch {
    return { message: "Não foi possível concluir a operação. Tente novamente." };
  }
}
export function submitProperty(id: string | null, form: FormData, navigate = true) {
  const values = Object.fromEntries(
    fields.map((key) => [
      key,
      key === "showAddress" ? form.get(key) === "on" : String(form.get(key) ?? ""),
    ]),
  );
  return send("property", id, values, navigate);
}
export function manageProperty(id: string, _previous: ActionState, form: FormData) {
  return send("manage", id, Object.fromEntries(form));
}
export function submitPhotos(id: string, payload: unknown) {
  return send("photos", id, payload);
}
