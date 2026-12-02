import "dotenv/config";
import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import type { PropertyType } from "@/generated/prisma/enums";

const records: {
  slug: string;
  title: string;
  type: PropertyType;
  district: string;
  rent: number;
  rooms: number;
  baths: number;
  area: number;
  parking: number;
  description: string;
  features: string[];
  photos: [number, string][];
}[] = [
  {
    slug: "casa-com-jardim",
    title: "Casa térrea com jardim",
    type: "HOUSE",
    district: "Aldeia",
    rent: 185000,
    rooms: 3,
    baths: 2,
    area: 110,
    parking: 2,
    description:
      "Casa térrea com sala integrada, jardim e uma varanda nos fundos. A cozinha tem espaço para mesa de refeições e acesso independente à área de serviço.",
    features: ["Jardim", "Varanda", "Área de serviço"],
    photos: [
      [0, "Fachada da casa térrea com jardim"],
      [3, "Pátio nos fundos da casa"],
    ],
  },
  {
    slug: "apartamento-com-varanda",
    title: "Apartamento com varanda",
    type: "APARTMENT",
    district: "Centro",
    rent: 145000,
    rooms: 2,
    baths: 1,
    area: 68,
    parking: 1,
    description:
      "Apartamento bem iluminado com sala e varanda integradas. Dois quartos, cozinha funcional e acesso conveniente a comércio e transporte no Centro.",
    features: ["Varanda", "Iluminação natural", "Garagem coberta"],
    photos: [[1, "Sala do apartamento com acesso à varanda"]],
  },
  {
    slug: "kitnet-bem-iluminada",
    title: "Kitnet prática e iluminada",
    type: "STUDIO",
    district: "Caranazal",
    rent: 78000,
    rooms: 0,
    baths: 1,
    area: 32,
    parking: 0,
    description:
      "Espaço compacto com cozinha integrada, banheiro separado e bancada para refeições. Próximo a mercados e serviços do bairro.",
    features: ["Cozinha integrada", "Bancada para refeições"],
    photos: [[2, "Interior da kitnet com cozinha integrada"]],
  },
];

async function seed() {
  if (process.env.NODE_ENV === "production")
    throw new Error("O seed é exclusivo de ambientes de desenvolvimento e teste.");
  const owner = await db.owner.upsert({
    where: { whatsapp: "demo-sem-contato" },
    update: {},
    create: { name: "Demonstração", whatsapp: "demo-sem-contato" },
  });
  for (const [index, record] of records.entries()) {
    if (await db.property.findUnique({ where: { slug: record.slug } })) continue;
    const images = [];
    for (const [position, [image, alt]] of record.photos.entries()) {
      const data = await storage.put(await readFile(`public/demo/property-${image}.webp`));
      images.push({ ...data, alt, position, cover: position === 0 });
    }
    await db.property.create({
      data: {
        slug: record.slug,
        reference: `DEMO-${index + 1}`,
        title: record.title,
        type: record.type,
        description: record.description,
        district: record.district,
        city: "Santarém",
        state: "PA",
        rentCents: record.rent,
        bedrooms: record.rooms,
        bathrooms: record.baths,
        area: record.area,
        parking: record.parking,
        features: record.features,
        ownerId: owner.id,
        demo: true,
        publication: "PUBLISHED",
        publishedAt: new Date(Date.now() - index * 1000),
        images: { create: images },
      },
    });
  }
  console.log("Imóveis de demonstração disponíveis.");
}
try {
  await seed();
} finally {
  await db.$disconnect();
}
