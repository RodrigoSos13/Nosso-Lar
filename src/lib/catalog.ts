import { z } from "zod";

export const propertyTypes = {
  HOUSE: "Casa",
  APARTMENT: "Apartamento",
  STUDIO: "Kitnet",
  OTHER: "Outro",
} as const;
export const availabilityLabels = {
  AVAILABLE: "Disponível",
  NEGOTIATING: "Em negociação",
  RENTED: "Alugado",
} as const;
export const publicationLabels = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  ARCHIVED: "Arquivado",
} as const;
export const typeSchema = z.enum(["HOUSE", "APARTMENT", "STUDIO", "OTHER"]);
export const availabilitySchema = z.enum(["AVAILABLE", "NEGOTIATING", "RENTED"]);
export const publicationSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);

export function parseMoney(value: string) {
  const input = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(input)) return NaN;
  const [whole, fraction = ""] = input.replaceAll(".", "").split(",");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

const areaCodes = new Set(
  "11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99".split(
    " ",
  ),
);

export function normalizePhone(value: string) {
  if (!/^\+?[0-9().\s-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  const national = /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
  if (
    (value.startsWith("+") && digits.length < 12) ||
    !/^\d{2}(?:[2-5]\d{7}|9\d{8})$/.test(national) ||
    !areaCodes.has(national.slice(0, 2))
  )
    return null;
  return "55" + national;
}

export function whatsappLink(phone: string, title: string, rent: number, url: string) {
  const number = normalizePhone(phone);
  if (!number) return null;
  const message = `Olá! Tenho interesse no imóvel ${title}, anunciado por ${money(rent)} mensais. Gostaria de obter mais informações.\n\nLink do imóvel:\n${url}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
export const canContact = (availability: keyof typeof availabilityLabels, demo: boolean) =>
  availability === "AVAILABLE" && !demo;

export function slugify(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90)
      .replace(/-$/, "") || "imovel"
  );
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);
const integer = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Informe um número inteiro.")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
const price = z
  .string()
  .transform(parseMoney)
  .pipe(z.number({ error: "Informe um valor como 1.250,00." }).int().min(0).max(100_000_000));
const optionalPrice = z.union([z.literal("").transform(() => null), price]);
export const propertyInput = z.object({
  title: z.string().trim().min(4, "Informe um título com pelo menos 4 caracteres.").max(100),
  description: z
    .string()
    .trim()
    .min(10, "Descreva o imóvel com pelo menos 10 caracteres.")
    .max(6000),
  type: typeSchema,
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/,
      "Informe uma UF brasileira.",
    ),
  address: optionalText(180),
  postalCode: z
    .string()
    .trim()
    .regex(/^(?:\d{5}-?\d{3})?$/, "Informe um CEP válido.")
    .transform((value) => value || null),
  showAddress: z.boolean(),
  rentCents: price.refine((value) => value > 0, "Informe um aluguel maior que zero."),
  depositCents: optionalPrice,
  area: z.union([z.literal("").transform(() => null), integer(1, 100000)]),
  bedrooms: integer(0, 50),
  bathrooms: integer(0, 50),
  parking: integer(0, 50),
  features: z
    .string()
    .max(1200)
    .transform((value) => [
      ...new Set(
        value
          .split(/[,\n]/)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ]),
  utilities: optionalText(1000),
  terms: optionalText(1500),
  ownerName: z.string().trim().min(2).max(100),
  whatsapp: z
    .string()
    .trim()
    .max(30)
    .transform(normalizePhone)
    .pipe(z.string({ error: "Informe um WhatsApp brasileiro com DDD." })),
  availability: availabilitySchema,
  publication: publicationSchema,
});

export const filtersSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  type: typeSchema.optional().catch(undefined),
  status: z.enum(["all", "AVAILABLE", "NEGOTIATING", "RENTED"]).catch("AVAILABLE"),
  min: optionalPrice.catch(null),
  max: optionalPrice.catch(null),
  rooms: z.union([z.literal("").transform(() => null), integer(0, 50)]).catch(null),
  sort: z.enum(["recent", "oldest", "price-asc", "price-desc"]).catch("recent"),
});
